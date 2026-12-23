// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-tutorial.js — THE FIRST HOURS, ONE CARD AT A TIME (week plan item 17; tutorial polish 2026-10-25)
//
// Tyler 2026-10-25 ("holy shit i didn't realize this tutorial was so bad"): the tutorial teaches the action bar
// DURING combat (spells and their runes, food and drink, conditions, slot order, Fight settings, setups), styles and
// roles, playing more than one hero, and the whole loop (selling and keeping loot, supplies, gear, gold, cooking, the
// farm, Tamsin, dying and Blessings). The curriculum is the designer's (PRIORITY_BOARD "Tutorial polish walkthrough
// (2026-10-25)", stages A-F, played on live): go -> fight -> plant -> the bar (spells need runes, eat on time, order
// matters) -> cash in -> sell or keep -> cook -> styles -> bless before the wolves -> Tamsin -> the Thicket -> paid ->
// keep this bar; reactive cards explain what just happened (you ate, you drank, you died, stamina is low, more heroes),
// and day-one cards each start on their own fact (juice, home, own runes, Blessings that cost gold).
//
// EVERY CARD IS FINISHED BY SOMETHING THE SERVER SAYS (CLAUDE.md §6): the bar the server shows and the bar it stored,
// its struck state, the bag and the hunt bag, the loot rules, the Blessings held, the death log, the hunt analyzer's
// supplies, the saved setups, the worn set, the land, the house, Tamsin's tally, the party. A "Got it" card finishes on
// a press the shell records in the residue (`coach.read`, display state like the death popup's seen mark); a reactive
// card the player only needs to read is marked read by the shell once it has been on screen long enough. Until the
// shell can record a read (`facts.read` absent), a card that finishes on one is passed by, never a wall.
//
// ROW SHAPE
//   { id, title, text, anchor, done, when?, ring?, hooks?, inWindow?, party?, reactive?, knowledge?, gotIt? }
//     anchor     the surface the card points at (TUTORIAL_ANCHORS); the shell rings the real control there
//                (src/shell/launcher.js ringPlan) and, when the anchor is a window, shows the card inside it
//     ring       what on that surface: { item } the bar slot holding it, { crop } the seed to plant,
//                { skill, work } the skill and its recipe, { task } Tamsin's task
//     hooks      the ring hooks the card's way needs that the client does not carry yet (lane 2 adds them); the
//                card shows without them. Tokens: {store} (the store rune B5 names), {slot} (the card's bar slot),
//                {other} (another hero's strip slot), {spell} (the rune spell offered), {shot} (the ammo stack 'No Ammunition' names)
//     inWindow   the words once the card shows INSIDE its window (it no longer says "open X")
//     hooksFirst a Hunts card whose press is on the ground's page and is not Enter (Bring all): its hooks ring before the ground's line
//     when      the facts the card needs to be on the hero's way (all of them); unmet = passed by
//     party      a PARTY card, met only by a hero in a party of 2+ whose Level opens its hunt
//     reactive   a card on its own fact, outside the chain: it is not capped by the guide's Level and the
//                never-backward walk ranks it beside the chain. Placed right after the first-minute cards it
//                interrupts the chain while its `when` holds; placed after the chain it waits for the chain
//     dayOne     a reactive first-day goal (juice, a house, own runes): capped at the solo chain's top Level like
//                the chain, so it never nags a hero the first day is behind
//     knowledge  a lesson a second hero is not asked again (another hero on the account past KNOWN_LEVEL)
//     gotIt      the card finishes on its Got it press (`read`); without it a `read` card is read on sight
//     holdOpen   under the hunt bar it keeps its words: never folds to a bare title (the title alone says nothing: 'Return to Town')
//     paced      it waits for its own moment on the hunt's clock (hunt_for), so a Got it on the card before never quiets it for the visit
//     text       may name a bar slot as {slot:<item id>}: cardFor() writes the server's slot there; a card with
//                a word builder (SAY) is stated from the facts, and one that cannot be stated truly is passed by
//     done       a fact kind (FACTS), or { kind: 'any', of: [...] }
//
// FACTS (src/session/tutorial-sections.js tutorialFactsOf; a field the server has not sent is null or absent):
//   levelXp, charLevel, skillLevel, benchLevel (the company's best trade Level), skillXp { skill: xp }, tradeXp { trade: xp } (the company's
//   trade XP, the server's trade_jobs.trades: Cooking, Farming and the rest are trades since the bench cut), huntId (the open hunt), visited (Set of hunts the
//   server has seen this hero in), unitKinds, inParty, partied (a party personal best on any ground), self (slot),
//   name, slots (the bar the server SHOWS: [{ type, id, store, conditions, enabled, usable, count } | null]),
//   stored (the bar it STORED: [{ type, id, conditions } | null]), discipline, role, stance, store (the server's
//   store rows), carried { item: n } (the hunt bag in a hunt, else the bag), bag { item: n }, stacks, bagCap,
//   bankStacks, lootRules { item: deposit|sell|ignore }, weapon (worn), armoured (wears armor or a shield), lastHunt (the latest hunt, open or ended), blessings { held, of, freeUntil, prices },
//   endReason (the latest hunt's, once ended), freeDeath (that hunt's mode takes nothing for a death: the Tower), towerBest (the Burning
//   Tower's best floor while the server sends its section, else null), death { xp, saved } (the newest death_log row), supplies [{ item,
//   source, count }] (this hunt's analyzer), huntMs, hpMax, presets (saved setups), landPlanted, land { ready, empty },
//   home { owned, next }, gold, staminaMs, tally { held, paid, weight, tasks { task: { kills, target, done } }, paidTasks [task] }, sessionId (the open hunt's), and from the SHELL (the lane 1 / lane 2
//   interface, src/session/tutorial-sections.js pointerCardOf's second argument): read (Set of read card ids), hid (Set of the
//   cards a server fact finishes that the player hid with Got it: passed by, see WHICH CARD IS UP),
//   roster [{ slot, level, name, open, hunting }], slotsOwned, playLimit, sellable (stacks Sell all loot sells
//   now), upgrades ([item] Equip upgrades would put on), back (the hunt the player came back to after an absence), slotCost (the next hero slot's price).
//
// No number is restated here: floors are read from hunts.js, pockets from hunt-grounds.js, the turnip's hours from
// gathering.js, Tamsin's task from tally-tasks.js, prices from the server's store rows, Blessings from the server's
// section, the stances from rule-subjects.js. validate() proves every name a card uses is real; the walk-through
// (every step doable from the steps before it plus the start kit, the bar cards against the real default bar) is
// tests/hunt-core/sewer.mjs `tutorial-walk-through`.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { WEIGHT_FOR_ROLE } from './hunt-roles.js';
import { HUNT_INDEX } from './hunts.js';
import { HUNT_GROUNDS, OPEN_GROUNDS } from './hunt-grounds.js';
import { runRulesOf } from './tower.js';
import { END_ORDER, STAMINA_LOW_MIN, BAG_NEAR_FULL_PM } from './hunt-sessions.js';
import { nextUnlocks } from './skill-unlocks.js';
import { reachableSources } from './catalogue-coherence.js';
import { SKILLS_DEF } from './skills.js';
import { CROPS } from './gathering.js';
import { KIT_RECIPES, TRADES, faceOf } from './trades.js';
import { tallyTask } from './tally-tasks.js';
import { ITEMS } from './items.js';
import { BASIC_INDEX } from './supply-basics.js';
import { LEVEL_REQ } from './gear-tiers.js';
import { roleWeaponOf, WEAPON_ROLES, SHIELD_ARM, shootsItem } from './hunt-roles.js';
import { isShield } from './shields.js';
import { deriveProfile } from '../core/member.js';
import { ABILITIES, abilitySkill, partyOnly } from './abilities.js';
import { skillLevelFromXp } from '../core/xp.js';
import { CONSUMABLES, ownVersionOf } from './consumables.js';
import { RUNE_FAMILIES } from './runes.js';
import { ROLE_DEFAULTS, ACTION_SET_LIMITS } from './rule-subjects.js';
import { START_EQUIPMENT, START_BAR } from './start-kit.js';
import { RECRUITS } from './recruits.js';
import { PARTY } from './party.js';
import { manyName } from './plurals.js';
import { DANGER_GROUNDS, DEPTHS } from './danger.js';
import { BAR_TEXT } from './text/bar.js';
import { t } from './player-text.js';
import { locale, joinWords, say, loc } from './lang.js';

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
  /* the Town menu's Burning Tower line (src/data/shell-windows.js `tower`, group town), then Enter */
  tower: anchor('the Burning Tower (src/shell/windows/tower.js), the Town menu\'s line, then Enter', 'tower', true),
  /* the Town menu's Hearth line, then Burn all */
  hearth: anchor('the Great Hearth (src/shell/windows/hearth.js), the Town menu\'s line, then Burn all', 'hearth', true),
  settings: anchor('Settings (src/shell/windows/settings.js), its icon, then the Help tab', 'settings', true),
  /* no icon of its own since the top bar's groups (2026-11-16): its way starts at the bar's setup press, a hook */
  hunt_prep: anchor('Hunt prep (src/shell/windows/hunt-prep.js), the bar\'s setup corner, then New setup', 'hunt-prep'),
  house: anchor('the House (src/shell/windows/house.js), its icon, then Buy', 'house', true),
  characters: anchor('the character strip\'s Character list (a phone: Heroes, then its sheet\'s), then Create hero on the characters screen', 'characters'),
  /* THE ROADS (lane/first-hour-rewrite): the Character window's Talents tab (shown only while the server sends the `talents` section), then its two ways */
  talents: anchor('the Character window\'s Talents tab (src/shell/windows/character/talents.js), its icon, the Talents tab, then its two ways', 'character', true, 'talents'),
  /* ...shown inside All characters too, where the recruits arrive (recruits-pane.js), its ring on the strip's tab (newcomer audit 2026-12-05) */
  strip: anchor('the character strip (src/app/character-strip.js), another hero\'s tab', 'characters'),
});

/** The window `card`'s controls live in (its card shows inside it while open), or null. */
export function coachWindow(card) {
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

const MORE = ['lesson', 'ring', 'when', 'hooks', 'inWindow', 'party', 'reactive', 'knowledge', 'gotIt', 'dayOne', 'holdOpen', 'paced', 'hooksFirst'];
const freeze = (v) => (Array.isArray(v) ? Object.freeze(v.map(freeze)) : v && typeof v === 'object' ? Object.freeze(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, freeze(x)]))) : v);
/* `next`: the card's action for the hunt summary's Next press (NEXT_ACTION below), only where its title says what happened, not what to do */
const step = (id, title, text, anchor, done, more) => Object.freeze({ id, title, text, anchor, done: freeze(done),
  ...Object.fromEntries(MORE.filter((k) => more && more[k] !== undefined).map((k) => [k, freeze(more[k])])),
  ...(Object.hasOwn(NEXT_ACTION, id) ? { next: NEXT_ACTION[id] } : {}) });

/** WHAT THE SUMMARY'S NEXT PRESS SAYS for `card` ("Next: Equip upgrades"): its action, a verb first. A card whose title names what happened
    ('Upgrades Found', QA pass 9) has its own action words (NEXT_ACTION); one whose title is already an action ('Sell Junk') says that. */
export const nextActionOf = (card) => (card ? card.next || card.title : null);

/* Her Thicket ladder in order; her cards name the first rung not paid. */
const THICKET_LADDER = Object.freeze(['thicket_gray_whelps', 'thicket_gray_wolves', 'thicket_briarcoats'].map(tallyTask));
const WOLVES = THICKET_LADDER[0], LAST_RUNG = THICKET_LADDER[THICKET_LADDER.length - 1];
const thicketRung = (f) => THICKET_LADDER.find((r) => !(f?.tally?.paidTasks || []).includes(r.id)) || LAST_RUNG;
/* The first place a new hero picks an armor weight: one sentence a weight (Tyler 2026-10-25, src/data/armour-weights.js). */
const takeWords = (r) => t('coach.tamsins_task', { count: r.count, label: r.label });
const TAMSIN_WAY = takeWords(WOLVES);
const wolvesWait = (f, r = thicketRung(f)) => t('coach.tamsin_pays', { count: f?.tally?.tasks?.[r.id]?.target || r.count, label: r.label, gold: r.gold });
const CELLAR = 'mill_cellar', THICKET = 'meadowbrook_thicket';
/* THE ROAD (owner 2026-12-22): the Cellar, then the Sewer with the new party (the Rat King), then the Thicket. FIRST is the ground the Cellar hands over to. */
const FIRST = 'millrace_sewer';
/* TAMSIN FIRST (designer 2026-11-10, the first ten minutes, played: the quit minute was 9, with nothing asked for five minutes and only junk in the bag).
   Her Cellar task is taken before the first hunt, counts inside it, and pays a helmet the hero wears at once. Its count and label are her row's. */
const RATS = tallyTask('cellar_giant_rats');
/* The party's first task, on the party's first ground (the Rat King in the Sewer): what a company of recruits is offered in place of the wolves. */
const KING = tallyTask('sewer_rat_king');
const RATS_WORDS = Object.freeze({ label: RATS.label, count: RATS.count, ground: HUNT_INDEX[CELLAR].name, level: HUNT_INDEX[FIRST].band[0], next: HUNT_INDEX[FIRST].name });
/* The first hour's lessons are for a hero under that ground's floor. */
const UNDER_FIRST = { kind: 'level_at', at: 1, below: HUNT_INDEX[FIRST].band[0] };
/* 'Next Hunting Ground' as a hero who never took her rats reads it (played 2026-11-10: Level 5 at 15 min 45 s of one unbroken first hunt). */
const BROOK = t('coach.brook', RATS_WORDS);
/* THE CELLAR'S REAL END (endsAtLevel; audit 2026-11-29 R-01): the second trip says when it ends, never "safe to close"; no end, the first trip's words */
const CELLAR_END = (Object.values(HUNT_GROUNDS).find((g) => g.hunt === CELLAR) || {}).endsAtLevel;
const ENDS = Number.isInteger(CELLAR_END) ? t('coach.keep_hunting', { end: CELLAR_END, next: HUNT_INDEX[FIRST].name }) : BROOK;
/* A second hero skips the knowledge cards once another hero on the account is past this Level (the designer's rule:
   it has lived through the first hour; the cards that set THIS hero's own state still show). */
export const KNOWN_LEVEL = 5;
/* 'Heavy Damage Taken' comes once the hero has eaten this many times in one hunt, at this many meals an hour or more: a
   count alone called 35 meals in 8.5 h a beating (panel 2026-11-01, about 4 an hour at full health). Measured: a practice-set
   tank eats 35-50 an hour at the Thicket's floor, 170-250 in the Glade under its floor, and 0-5 in armor in band. */
const BEATING_EATS = 3;
const BEATING_PER_HOUR = 30;
/* THE FOOD LESSONS WAIT FOR A HERO WHO IS SPENDING FOOD (designer 2026-11-15, the playthrough audit's F5 and F4; PRIORITY_BOARD "2026-11-15 The
   audit's balance findings"). 'Food Timing' came after three meals in a hunt, however long the hunt: the audit's hero ate 8 in two hours of the
   Thicket and 0 of 216 in ten hours of Wickstead, and was walked through two windows to save 4 HP a bite. Measured on the real settle
   (tools/balance-sim/audit-table.mjs food, the start bar, 2 x 1 h a row): on Normal a hero in its Level's gear eats 0 to 0.5 times an hour from
   Level 1 to 15 and one in the practice kit 0 to 6.5 on Wickstead; the heroes food matters to eat 20 to 96 an hour (Dangerous in gear from Level 5)
   and 11 to 31 (the Thicket at 5 to 8 with no armor). The line sits between: this many meals in the hunt, at this many an hour or more. */
const FOOD_LESSON_EATS = 6;
const FOOD_LESSON_PER_HOUR = 12;
const SPENDING_FOOD = Object.freeze({ kind: 'eating_fast', n: FOOD_LESSON_EATS, perHour: FOOD_LESSON_PER_HOUR });
/* "Cook more before it runs out" waits for food that WILL run out (QA pass 14: it came at the first meal, 149 of 150 left): the own food this hunt
   eats lasts under FOOD_LOW_MIN at the hunt's own rate, read over at least FOOD_LESSON_EATS meals (an hour is time to cook a batch in town). */
const FOOD_LOW_MIN = 60;
/* The bag counts as nearly full at this share of its stacks (the designer's 80 of 100: hunt-sessions.js BAG_NEAR_FULL_PM, the one line). */
const BAG_NEAR_FULL = BAG_NEAR_FULL_PM / 1000;
/* 'Turnip Juice' waits for a hunt that has bought this many of the store's drinks (designer 2026-10-31,
   lane/b-core-loop-20h, played: a sword hero carrying Turnip Juice drank ONE store juice in twelve hours, and the card
   sat over the town's What next line for two days; a Mage buys about 35 an hour, 10 is under twenty minutes of hers). */
const JUICE_BOUGHT = 10;
/* The Level the house and own-rune cards wait for (the designer's day-one plan: past the Thicket's first half hour).
   8 -> 7 (designer 2026-10-28, lane/b-first-hour): on the 10-25 curve Level 8 is about two hours in, so the day-one goals
   sat unseen through a first evening; Level 7 is about 40 minutes, the Thicket's first half hour. */
const DAY_ONE_LEVEL = 7;
/* A job's kit recipe row by its face (src/data/trades.js KIT_RECIPES): the lowest band's, the one a new hero works first. */
const jobFor = (item) => KIT_RECIPES.filter((r) => faceOf(r.kind, r.band) === item).sort((a, b) => a.band - b.band)[0] || null;
/* Eat on time: Configure action's − and + move an HP condition in 5% steps (configure-action.js nudge), and the card
   never asks a hero to eat below the designer's 50%. */
const PCT_STEP = 5, EAT_FLOOR_PCT = 50;
const IN_TOWN = { kind: 'in_town' }, HUNTING = { kind: 'hunting' };
/* THE FIRST SEWER HUNT'S BEATS (lane/teach-first-hunt): in a party, in the Sewer, `s` seconds into the hunt by the server's clock */
const SEWER = FIRST;
const SEWER_AT = (s) => [{ kind: 'in_party' }, { kind: 'hunt_for', hunt: SEWER, min: s * 1000 }];
/* ...and the three that wait for the moment they matter (02-architecture 8b.5: six cards in four minutes read as a tour): in a party,
   hunting, the first time the hero's Target or Distance leaves its role's default (the server's setting), or the party first falls back */
const AT_MOMENT = (fact) => [{ kind: 'in_party' }, HUNTING, fact];
/* THE MILL CELLAR'S LESSONS (Tyler 2026-12-19, played on live: "no teaching of the game during the first sewer hunt", "it forces me to click
   got it", "food heals you, drinks raise your mana ... so many missed opportunities"). A hero alone in the Cellar is taught the bar it fights
   with, one short lesson at a time, each on the real control. The first opens once the server's hunt clock passes CELLAR_LESSONS_FROM; each
   later one opens when the one before is READ, and never on the clock alone: the hunt clock reaches the client in coarse steps, and a run
   timed on it skipped whole lessons unseen (played 2026-12-19). NOTHING IS FORCED: the shell reads a lesson for the player once it has stood
   on screen its time (src/shell/coach-lessons.js LESSON_SHOW_MS, 22 seconds), Next moves on at once and Back steps to the one before
   (the shell's pin, facts.pin). Measured on the local world (Tyler 2026-12-19: "3-5 minutes ish",
   "enough to get through all of the steps"): the Cellar ends itself at Level 5 in 3.1 to 5.0 minutes, and seven lessons of 22 s from 10 s are over before it. */
const CELLAR_LESSONS = Object.freeze(['cellar_hp', 'cellar_mana', 'cellar_bar', 'cellar_rule', 'cellar_waits', 'cellar_loot', 'cellar_end']);
const CELLAR_LESSONS_FROM = 10;
const cellarLesson = (id) => {
  const i = CELLAR_LESSONS.indexOf(id);
  return { done: READ, more: { lesson: 'cellar', gotIt: true, paced: true, holdOpen: true,
    when: [{ kind: 'lesson_open', hunt: CELLAR, min: CELLAR_LESSONS_FROM * 1000, ...(i ? { after: CELLAR_LESSONS[i - 1] } : {}) }] } };
};
const lessonStep = (id, title, text, anchor, more) => { const l = cellarLesson(id); return step(id, title, text, anchor, l.done, { ...l.more, ...(more || {}) }); };
/* WHAT THE FIRST TWO HUNTS DON'T NEED WAITS (panel 2026-11-01: eighteen cards before the second hunt, boredom peaking at "Decide
   once"): the first ground past the Cellar is where a hero has time to read, and the second return is when a bag has something to decide about. */
const FIRST_BEHIND = { kind: 'been', hunt: FIRST };
/* The first ground's floor reached: the Cellar's wait is done, and the leave waits for it (12-targets 24.2). The Thicket's own cards wait for the Thicket's. */
const FIRST_OPEN = { kind: 'unlock', hunt: FIRST };
const THICKET_OPEN = { kind: 'unlock', hunt: THICKET };
/* WHAT TO WANT, ONCE EACH (the same ruling): the Weighhouse when it opens (hr_market_config's default: the window says the live Level, and
   sewer.mjs pins this to its migration), the Roll of Honor from the first Level the gear runs thin (none from 18 to 30). It opens on either
   route the server takes (hr_market_eligible, 2027-03-03-market-bench-gate.sql): the Level, or a bench skill (skills.js `artisan`) at its own level. */
export const WEIGHHOUSE_LEVEL = 5;
export const WEIGHHOUSE_BENCH = 30;
export const marketOpenFor = (level, bench) => (Number.isInteger(level) && level >= WEIGHHOUSE_LEVEL) || (Number.isInteger(bench) && bench >= WEIGHHOUSE_BENCH); // the Path's door (path-sections.js); an unsent bench opens nothing
export const ROLL_LEVEL = 16;
/* THE BURNING TOWER, once (the design's walk-through, origin/lane/d-burning-tower §9 steps 2-6: a hero hunts to Level 10, about 6 hours, then
   climbs; a Level 10 party holds floor 16 and the first key is Floor 40's). Only while the server sends the Tower's section. */
export const TOWER_LEVEL = 10;
/* The Remains in the bag that make the Great Hearth worth the walk: about a full fire of the first hunts' Bones */
const HEARTH_HELD = 20;
/* A hero past the guide's last ground has found them. */
const WANT_BELOW = HUNT_INDEX.wickstead.band[1] + 1;
/* THE CARDS THAT SAY "JUST NOW" stand aside in a hunt the player has just come back to: they speak of what nobody watched. */
const FRESH = { kind: 'fresh_hunt' };
const READ = { kind: 'read' };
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

const CELLAR_LESSON_IDS = CELLAR_LESSONS;
/* THE NEXT PRESS'S ACTION for each card whose title says what happened, not what to do (nextActionOf; QA pass 9: "Next: Better gear found"
   beside Hunt again). Every card the press can name opens on a verb (tests/tutorial-once.mjs TO-5). */
const NEXT_ACTION = Object.freeze({
  tamsins_rats: t('coach.next_tamsins_rats'),
  to_the_cellar: t('coach.next_enter', { ground: HUNT_INDEX[CELLAR].name }),
  load_shot: t('coach.next_load_shot'),
  load_shot_hunt: t('coach.next_load_shot'),
  tamsin_owes: t('coach.next_tamsin_owes'),
  talent_point: t('coach.next_talent_point'),
  stamina_low: t('coach.next_stamina_low'),
  first_eat: t('coach.next_first_eat'),
  first_drink: t('coach.next_first_drink'),
  job_due: t('coach.next_job_due'),
  sewer_work: t('coach.next_sewer_work'),
  back_to_party: t('coach.next_enter', { ground: HUNT_INDEX[SEWER].name }),
  equip_upgrades: t('coach.next_equip_upgrades'),
  great_hearth: t('coach.next_hearth'),
  burning_tower: t('coach.next_enter', { ground: t('coach.tower_title') }),
  storage: t('coach.next_storage'),
  no_defense: t('coach.next_no_defense'),
  back_down: t('coach.next_enter', { ground: HUNT_INDEX[CELLAR].name }),
  ...Object.fromEntries(CELLAR_LESSON_IDS.map((id) => [id, t('coach.next_earn_the_thicket', RATS_WORDS)])),
  recruit_town: t('coach.next_recruit_town'),
  spell_runes: t('coach.next_spell_runes'),
  food_order: t('coach.next_food_order'),
  food_when: t('coach.next_food_when'),
  party_own: t('coach.next_party_own'),
  juice_slot: t('coach.next_juice_slot'),
  home: t('coach.next_home'),
  own_runes: t('coach.next_own_runes'),
  rats_count: t('coach.next_rats_count', RATS_WORDS),
  earn_the_thicket: t('coach.next_earn_the_thicket', RATS_WORDS),
  go_below: t('coach.next_enter_party', { ground: HUNT_INDEX[KING.hunt].name }),
  tamsins_task: t('coach.next_tamsins_task'),
  sewer_task: t('coach.next_tamsins_task'),
  into_the_thicket: t('coach.next_enter', { ground: HUNT_INDEX[THICKET].name }),
  tamsin_pays: t('coach.next_tamsin_pays'),
  harvest_juice: t('coach.next_harvest_juice'),
  bless_paid: t('coach.next_bless_paid'),
  /* the first Sewer hunt's lessons (lane/teach-first-hunt): what each asks of the player is to hunt on with the party */
  ...Object.fromEntries(['sewer_party', 'sewer_target', 'sewer_distance', 'sewer_bar', 'sewer_bars', 'sewer_aggro', 'sewer_analyzer', 'sewer_away'].map((id) => [id, t('coach.next_sewer')])),
});

export const HUNT_TUTORIAL = Object.freeze([
  /* ── THE WEAPON IS THE STYLE, ONCE HOME FROM THE FIRST HUNT (designer 2026-11-12, first-30 play: before any hunt it sent a new
     hero into the bag instead of to the Cellar; the kit's sword needs nothing loaded, and load_shot still catches a bow). ── */
  step('styles', 'Weapons and Fighting Style',
    'Equip another weapon in town to switch style.',
    'inventory', { kind: 'any', of: [READ, { kind: 'weapon_changed' }] },
    { knowledge: true, gotIt: true, when: [IN_TOWN, { kind: 'kills', atLeast: 1 }, { kind: 'below_met', hunt: SEWER }] }),
  /* ── A. Before the first pull ───────────────────────────────────────── */
  /* Before the first hunt only: a hero who has hunted meets her at the Thicket's card (tamsins_task), as before. */
  step('tamsins_rats', t('coach.tamsins_rats_title'), t('coach.tamsins_rats', RATS_WORDS),
    'tally', orGotIt({ kind: 'tally_taken', task: RATS.id }), { gotIt: true, when: [IN_TOWN, { kind: 'unhunted' }], ring: { task: RATS.id },
      inWindow: t('coach.tamsins_rats_in', RATS_WORDS) }),
  step('to_the_cellar', 'Mill Cellar',
    'Open Hunts, pick the Mill Cellar and press Enter.',
    'hunt_picker', { kind: 'enter', hunt: CELLAR },
    /* "Select Mill Cellar, then Enter": on a phone the sheet opens on the list, so the first press is the row
       (playtest 2026-10-29: the card said Enter while the ring sat on the row) */
    { inWindow: 'Select Mill Cellar, then the Enter button.' }),
  /* ── A BOW WITH NOTHING LOADED (first-hour play 2026-10-31: the kit's bow shot nothing for 7 minutes and no card said
     why, since the first kill's card waits for a kill that never comes). Equip loads a shot now (bag-model.js equipOps);
     these catch a hero who took it off or came by another door. First, so they stand before that wait. ── */
  step('load_shot', 'No Ammunition',
    'Load arrows from the bag onto the Action Bar.',
    'inventory', { kind: 'shot_ready' }, { when: [IN_TOWN, { kind: 'no_shot' }],
      hooks: ['[data-hs-win="inventory"] .hw-pocket[data-item="{shot}"]', '[data-hs-win="inventory"] .hw-pick[data-item="{shot}"] [data-hs-act="primary"]'] }),
  step('load_shot_hunt', 'No Ammunition',
    'Leave the hunt, then load arrows from the bag.',
    'hunt_topbar', { kind: 'shot_ready' }, { when: [HUNTING, { kind: 'no_shot' }] }),
  /* ── B. The first hunt: the cards the server finishes on its own come first (AUTO_KINDS) ── */
  step('first_kill', 'Automatic Combat',
    'Combat is automatic, even with the game closed.',
    'world', { kind: 'kills', atLeast: 1 }, { knowledge: true }),
  /* THE CELLAR'S LESSONS, in order (CELLAR_LESSONS): the HP bar and food, mana and drinks, the bar's order, a slot's rule
     (hands-on: the slot is ringed and its words follow into Configure action), why a slot waits, the loot, and when and why the Cellar ends. */
  lessonStep('cellar_hp', t('coach.cellar_hp_title'), t('coach.cellar_hp_any'), 'action_bar'),
  lessonStep('cellar_mana', t('coach.cellar_mana_title'), t('coach.cellar_mana_any'), 'action_bar'),
  lessonStep('cellar_bar', t('coach.cellar_bar_title'), t('coach.cellar_bar'), 'action_bar'),
  lessonStep('cellar_rule', t('coach.cellar_rule_title'), t('coach.cellar_rule_any'), 'action_bar'),
  lessonStep('cellar_waits', t('coach.cellar_waits_title'), t('coach.cellar_waits'), 'action_bar'),
  lessonStep('cellar_loot', t('coach.cellar_loot_title'), t('coach.cellar_loot'), 'inventory', { inWindow: t('coach.cellar_loot_in') }),
  lessonStep('cellar_end', t('coach.cellar_end_title'), t('coach.cellar_end', { end: CELLAR_END, ...RATS_WORDS }), 'hud_vitals'),
  /* Shown from the first kill until Level 2 lands, so it never names the Level (playtest 2026-10-29: "Level 2" sat
     over a bar that read Lv 1). */
  step('first_level', 'Leveling',
    'Kills grant XP. The ring around the Level shows progress. Each Level raises health and mana.',
    'hud_vitals', { kind: 'level' }, { knowledge: true, holdOpen: true, when: [{ kind: 'untaught', card: 'cellar_hp' }] }),
  /* (at the first Level or not at all: once the Cellar's run has begun it is never brought back, in the hunt or in town. Played 2026-12-19:
     it stood again at minute 5, Level 4, after the last lesson) */
  /* THE COUNT IS DONE: ahead of every lesson of the first hunt, so a hero who pressed nothing still hears it. The hunt bar's Leave is ringed. */
  step('tamsin_owes', t('coach.tamsin_owes_title'), Number.isInteger(CELLAR_END) ? t('coach.tamsin_stay', { end: CELLAR_END, ...RATS_WORDS }) : t('coach.tamsin_owes', RATS_WORDS),
    /* ONE TRIP (Tyler 2026-12-19: "it tells you to leave and turn in Tamsin's quest, but then we have to go back into the sewer?"): the count is done a
       minute or two before the Cellar ends itself at Level 5, so the card says to stay; nothing rings Leave. With no end on the ground, the old way. */
    Number.isInteger(CELLAR_END) ? 'world' : 'hunt_topbar', IN_TOWN, { holdOpen: true, when: [HUNTING, UNDER_FIRST, { kind: 'tally_counted', task: RATS.id }] }),
  /* ── Reactive cards that interrupt the chain (after the first-minute cards, so the shell's "passed" rule never
     replays one of those). Each starts on its own fact and explains what just happened. ── */
  /* ── THE FIRST SEWER HUNT TEACHES THE GAME (Tyler 2026-12-06, played: "boring stand-and-watch"; lane/teach-first-hunt, the designer's beats).
     The party's first hunt is where every hero's job, the Target, the Distance, the bars and the analyzer all mean something, so it is
     taught there, one card at a time, each on the hunt's own clock (SEWER_AT: the server's hunt time) so a beat lands about once a minute
     and the analyzer's waits for its per-hour numbers. Nothing pauses: the hunt is the server's, and on Steady the party falls back before a
     death, so reading is safe. Each card is read once for the account (Got it), never a wall, and a card it cannot say truly is passed by
     (SAY). Reactive, so they interrupt the chain only while the party hunts the Sewer; the chain's own cards wait behind them. ── */
  step('sewer_party', t('coach.sewer_party_title'), t('coach.sewer_party_any'),
    'world', READ, { reactive: true, gotIt: true, paced: true, when: SEWER_AT(0), hooks: ['[data-hs-widget="party"]'] }),
  step('sewer_target', t('coach.sewer_target_title'), t('coach.sewer_target_any'),
    'hud_vitals', READ, { reactive: true, gotIt: true, paced: true, when: AT_MOMENT({ kind: 'target_changed' }), hooks: ['.hb-pl-row.is-target select'] }),
  step('sewer_distance', t('coach.sewer_distance_title'), t('coach.sewer_distance'),
    'hud_vitals', READ, { reactive: true, gotIt: true, paced: true, when: AT_MOMENT({ kind: 'distance_changed' }), hooks: ['[data-coach-hook="distance"]'] }),
  step('sewer_bar', t('coach.sewer_bar_title'), t('coach.sewer_bar'),
    'action_bar', READ, { reactive: true, gotIt: true, paced: true, when: SEWER_AT(120) }),
  step('sewer_bars', t('coach.sewer_bars_title'), t('coach.sewer_bars_any'),
    'strip', READ, { reactive: true, gotIt: true, paced: true, when: SEWER_AT(180), hooks: ['.char-tab[data-slot="{other}"]'] }),
  /* WHO THE MONSTERS GO AFTER (Tyler 2026-12-06: "mobs are always going after the healer, players need to understand WHY"): no threat meter
     (targeting.js), a shooter on the farthest hero (shooters.js), so the hero standing farthest back is the kobolds' mark. The options, on the real controls.
     It names the Sewer's kobolds, so it speaks in the Sewer only (QA mid 12-11: a first fall back in Wickstead raised it, with no kobold there). */
  step('sewer_aggro', t('coach.sewer_aggro_title'), t('coach.sewer_aggro'),
    'hud_vitals', READ, { reactive: true, gotIt: true, paced: true, when: [...AT_MOMENT({ kind: 'fell_back' }), { kind: 'in_hunt', hunt: SEWER }], hooks: ['[data-coach-hook="distance"]'] }),
  /* the per-hour rows wait 10 minutes (hud.an_later), so the card does too: it speaks once the numbers it names are on screen */
  step('sewer_analyzer', t('coach.sewer_analyzer_title'), t('coach.sewer_analyzer'),
    'hud_vitals', READ, { reactive: true, gotIt: true, paced: true, when: SEWER_AT(600), hooks: ['[data-hs-widget="analyzer"]'] }),
  step('sewer_away', t('coach.sewer_away_title'), t('coach.sewer_away'),
    'hud_vitals', READ, { reactive: true, gotIt: true, paced: true, when: SEWER_AT(720), hooks: ['[data-coach-hook="stamina"]'] }),
  /* TOWN WORK IN THE FIRST HOUR (blind audit 2026-12-07: a party's Sewer day left no hero idle to work). Twenty minutes in, one hero comes
     home to cook while the rest hunt on; Cook food, Job done and Back to your party walk it out and back in about 20 minutes. */
  /* Its rings: the party's "The rest hunt on" while the rule reads All come home (party-leave.js; a company's party starts there), then Leave hunt */
  step('sewer_work', t('coach.sewer_work_title'), t('coach.sewer_work'),
    'world', { kind: 'any', asks: true, of: [READ, IN_TOWN] }, { reactive: true, gotIt: true, paced: true, when: SEWER_AT(1200),
      hooks: ['[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]:not([disabled])', '[data-hs-act="rule-hunt-on"][aria-pressed="false"]:not([disabled])'] }),
  /* ...home while the party hunts on: cook first, Job done, then back down; only while another own hero hunts and this one is in the party */
  step('cook_party', t('coach.cook_food_title'), t('coach.cook_food'),
    'crafting', { kind: 'any', of: [{ kind: 'trade_xp', trade: 'cooking' }, { kind: 'job_open' }] }, { reactive: true, when: [IN_TOWN, { kind: 'been', hunt: SEWER }, { kind: 'in_party' },
      { kind: 'own_hero_hunting' }], ring: { job: 'meal_b0' }, inWindow: t('coach.cook_food_in') }),
  step('back_to_party', t('coach.back_to_party_title'), t('coach.back_to_party', { ground: HUNT_INDEX[SEWER].name }),
    'hunt_picker', { kind: 'in_hunt', hunt: SEWER }, { reactive: true, when: [IN_TOWN, { kind: 'been', hunt: SEWER }, { kind: 'in_party' }, { kind: 'own_hero_hunting', hunt: SEWER },
      { kind: 'job_idle' }, { kind: 'trade_xp', trade: 'cooking' }], inWindow: t('coach.back_to_party_in', { ground: HUNT_INDEX[SEWER].name }) }),
  /* A TALENT POINT (the Roads, 17 section 13: a point from Level 2; lane/first-hour-rewrite): first among the reactive cards. The popup asks first, in town
     (src/shell/talent-ask.js); this stands after its Later, and speaks in a hunt only past the Cellar: the first fight is watched, not left for a window. Passed by while the switch is off (no `talents`
     section). Got it hides it: the Talents tab keeps the count, and either way spends every later one. */
  step('talent_point', t('coach.talent_point_title'), t('coach.talent_point'),
    'talents', orGotIt({ kind: 'talents_spent' }), { reactive: true, gotIt: true, when: [{ kind: 'level_at', at: 2 }, { kind: 'talents_left' }, { kind: 'not_in', hunt: CELLAR }],
      inWindow: t('coach.talent_point_in'),
      hooks: ['[data-hs-win="character"] .hw-tab[data-tab="talents"]', '[data-hs-win="character"] [data-hs-act="tl-way"]:not([disabled])'] }),
  /* THE RECRUITS (Tyler RD-Q6 a, 2026-11-22; 1053-recruits.sql): one hero first; when the server says its recruit press is ready (Level 5, the
     `recruits` section), this card points at it: All characters, then its one press. Done when the account holds a second hero. */
  /* WHILE HUNTING ALONE, FIRST (the designer's 2026-12-10 re-read: behind Depth, food, drink and the stance it never showed in 2 h 45 min of the
     Thicket, each Got it keeping the next card quiet to the next Level): the end card offers the recruits in town, and a hero who went on alone
     walks the town cards to its ground; in the hunt this card leads the hunt's tips (the designer kept it first, 2026-12-10: recruiting is the
     first hour's biggest choice). One Got it is the ACCOUNT's read (orGotIt), so no hero of it is asked again, on any hunt; the end card and the
     party panel's Recruit rows still offer the recruits (TO-14). */
  step('more_heroes', 'Recruits Available',
    t('coach.more_heroes', { count: RECRUITS.count }),
    /* A card that asks never walls: played 2026-11-01, a hero who wants one hero sat on this card in every hunt past 5 minutes, ahead of the Thicket's lessons. */
    'characters', orGotIt({ kind: 'heroes', atLeast: 2 }),
    { reactive: true, knowledge: true, gotIt: true, when: [HUNTING, { kind: 'recruits_ready' }],
      /* the strip's All characters (a phone's strip calls it Heroes, UI-10), then in that window its one press */
      hooks: ['.char-tool.is-all', '[data-hs-act="recruit-go"]'] }),
  /* THE DANGER SCALE, ONCE (02 package 3; 12-targets 2.6: the player sees only "Depth N of 20"): the first hunt on a ground the scale opens on */
  step('depth', 'Depth', t('coach.depth'),
    'hud_vitals', READ, { reactive: true, knowledge: true, gotIt: true, when: [HUNTING, { kind: 'on_scale' }] }),
  /* THE FIRST FALL BACK, EXPLAINED (20 section 3.1: "nothing explained the edge before"): the newest hunt's report holds one and no death */
  step('fell_back', t('coach.fell_back_title'), t('coach.fell_back'),
    'hud_vitals', READ, { reactive: true, knowledge: true, gotIt: true, when: [{ kind: 'fell_back' }] }),
  step('stamina_low', 'Low Stamina',
    t('coach.stamina_low'),
    'hud_vitals', READ, { reactive: true, when: [HUNTING, { kind: 'stamina_low' }], hooks: ['[data-coach-hook="stamina-buy"]'] }),
  step('first_death', 'Get a Blessing',
    t('coach.bless'),
    'services', { kind: 'blessed' }, { reactive: true, when: [IN_TOWN, { kind: 'died' }, { kind: 'below_free' }],
      inWindow: 'Press Bless.', hooks: TO_BLESS }),
  step('first_eat', 'Low Food',
    'Cook more food to save gold.',
    'action_bar', READ, { reactive: true, when: [HUNTING, FRESH, { kind: 'food_low', min: FOOD_LOW_MIN, n: FOOD_LESSON_EATS }] }),
  step('first_drink', 'Brewing Drinks',
    'Brew drinks in town to save gold.',
    'action_bar', READ, { reactive: true, when: [HUNTING, FRESH, { kind: 'drank' }] }),
  /* Tyler 2026-10-25: the stance, chase and distance sit ON the bar's right side, never behind the sliders popup. */
  step('fight_settings', 'Heavy Damage Taken',
    'Set Fighting Style to Defensive.',
    /* done once the style moved, or it reads Defensive already (a tank's own default since 1621-party-styles-role-defaults: one on it was told to set it) */
    'hud_vitals', { kind: 'any', of: [READ, { kind: 'stance_changed' }, { kind: 'stance_defensive' }] },
    /* off the scale only: on it the party falls back by itself and the Risk is the answer (fell_back, risk_pick) */
    { reactive: true, knowledge: true, gotIt: true, when: [HUNTING, FRESH, { kind: 'off_scale' }, { kind: 'eating_fast', n: BEATING_EATS, perHour: BEATING_PER_HOUR }], hooks: ['[data-coach-hook="stance"]'] }),
  /* Gated on THIS hero's Level (the server's level_xp), not only on the account having a second hero in town: a
     reactive card here interrupts the chain, so a Level 2 hero beside an older one was asked to party before its own
     Cellar steps (played on live 10-28, Pellow beside Corliss). Past the Cellar stretch it fits. */
  /* A card that asks never walls (optimizer panel 11-03: "Next: Hunt together" for two days over a woodcutting alt, and nothing behind it was reached). */
  /* Every hero in one party (played 2026-11-23: done on the first invite, it left two recruits standing in town): it stays, naming the next
     hero outside the party, until none is left, or its Got it. */
  step('party_own', 'Party Hunting',
    'Open Hunts and press Bring all.',
    'hunt_picker', { kind: 'any', asks: true, of: [READ, { kind: 'party_gathered' }, { kind: 'party_hunted' }] }, { reactive: true, gotIt: true, when: [IN_TOWN, { kind: 'level_at', at: HUNT_INDEX[FIRST].band[0] }, { kind: 'own_hero_out' }],
      inWindow: 'Press Bring all.', hooksFirst: true, hooks: ['[data-hs-win="hunts"] [data-hs-act="bring-all"]', '[data-hs-win="hunts"] [data-hs-act="bring"][data-slot="{other}"]'] }),
  /* A PARTY GOES BELOW BEFORE THE WOLVES, right after it is made (Tyler 2026-11-18 "Yes, open at 5"; 02-architecture 8b.1): a four there earns about 1.6x the same
     heroes alone in the Thicket. HER TASK BEFORE THE DOOR (playtest loop 4: a four went straight down and took nothing from her board mid-hunt) */
  step('sewer_task', 'Task: The Rat King',
    t('coach.tamsins_task_party', { label: KING.label }),
    'tally', orGotIt({ kind: 'tally_taken', task: KING.id }), { gotIt: true, ring: { task: KING.id }, inWindow: t('coach.tamsins_task_party_in', { label: KING.label }),
      when: [IN_TOWN, { kind: 'in_party' }, { kind: 'level_at', at: RECRUITS.atLevel, below: RECRUITS.atLevel + 3 }, { kind: 'unvisited', hunt: SEWER }] }),
  step('go_below', 'Enter The Sewer as a Party',
    t('coach.go_below'),
    'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' }, { party: true, when: [IN_TOWN], inWindow: t('coach.go_below_in') }),
  /* THE RISK PICK, AT THE FIRST PARTY GROUND ON THE SCALE (20 sections 1.2 and 3.1; the Hunts window's Risk row, company-pane.js). Steady is set
     with no press, so the card says so and names the one stance that can die. Passed by until a ground at the recruits' Level is on the scale.
     Back from the first hunt on the scale, once for the account (the taught list). Not `knowledge`: a four levels together would pass it by. */
  step('risk_pick', t('coach.risk_pick_title'), 'Open Hunts and choose a Risk.',
    'hunt_picker', orGotIt({ kind: 'risk_set' }), { reactive: true, gotIt: true,
      when: [IN_TOWN, { kind: 'level_at', at: RECRUITS.atLevel }, { kind: 'scale_ground' }, FIRST_BEHIND],
      hooks: ['[data-hs-win="hunts"] [data-hs-act="stance"][data-risk="steady"]'] }),
  /* A FINISHED JOB HOLDS ITS HERO (audit 2026-11-29 R-02): in town, while the server says the job is done, ring the Work window's Collect. */
  step('job_due', t('coach.job_due_title'), t('coach.job_due'),
    'crafting', orGotIt({ kind: 'job_idle' }), { reactive: true, gotIt: true, when: [IN_TOWN, { kind: 'job_due' }], ring: { collect: true },
      inWindow: t('coach.job_due_in') }),
  step('equip_upgrades', 'Upgrades Found',
    'Open Inventory and press Equip upgrades.',
    'inventory', { kind: 'upgrades_none' }, { reactive: true, when: [IN_TOWN, { kind: 'upgrades' }],
      inWindow: 'Press Equip upgrades.',
      /* the hunt summary's Back in town Equip row while that card shows (a card about the return rings its row, never the summary's gold press), then the bag's Equip upgrades */
      hooks: ['[data-hs-win="hunt-summary"] [data-hs-act="town"][data-step="equip"]', '[data-hs-win="inventory"] [data-hs-act="equip-upgrades"]'] }),
  step('storage', 'Inventory Nearly Full',
    'Deposit stacks in Storage.',
    'storage', { kind: 'any', of: [READ, { kind: 'stored_stack' }] }, { reactive: true, gotIt: true, when: [{ kind: 'bag_full' }] }),
  /* DEFENSE THAT NEVER TRAINS (designer 2026-10-28): it rises only from blows taken in armor or behind a shield
     (Tyler 2026-10-18; core/vitals.js wearsArmour). The kit's Practice Shield trains it, but a hero who took up a staff,
     a bow, the hatchets or the club wears nothing that counts. In town with nothing worn that counts (its first-minute
     cards come before it, so never ahead of the first hunt), the card says so and names the Shop's piece every style
     can wear; wearing one finishes it. */
  step('no_defense', 'Defense Not Training',
    'Buy Leather Gloves in the Shop and wear them.',
    'shop', { kind: 'any', of: [READ, { kind: 'armoured' }] },
    { reactive: true, gotIt: true, when: [IN_TOWN, FIRST_BEHIND, { kind: 'unarmoured' }],
      inWindow: 'Press Buy, then Leather Gloves.', hooks: ['[data-hs-win="shop"] .hw-tab[data-tab="buy"]'] }),
  /* PLANT YOUR LAND, IN TOWN (audit 2026-11-18 A4: two minutes into the first hunt it said "Plant a Turnip Seed in each empty plot" with no word
     on where the land is, and the Farm lives in the Town menu). Back from the first hunt, before the hero goes back down, the card names the way
     there and rings it (the Town menu, then its Farm): the turnips grow while the hero hunts. Under the Thicket's floor, or back from it if not done. */
  step('plant_land', 'Plant the Farm',
    t('coach.plant_land'),
    'farm', orGotIt({ kind: 'planted', crop: 'turnip' }), { gotIt: true, when: [IN_TOWN, LESSON], ring: { crop: 'turnip' }, inWindow: t('coach.plant_land_in') }),
  /* PAID, AND BACK DOWN: after "Wear what you found" and the Hearth (reactive, above), and ahead of the hunt's own lessons, which wait for the hunt.
     The second trip, at the minute the designer would have quit. */
  step('back_down', t('coach.back_down_title', RATS_WORDS), t('coach.back_down', RATS_WORDS),
    'hunt_picker', { kind: 'in_hunt', hunt: CELLAR }, { when: [IN_TOWN, UNDER_FIRST, { kind: 'tally_paid_for', task: RATS.id }, { kind: 'party_under', below: CELLAR_END || HUNT_INDEX[THICKET].band[0] }],
      inWindow: t('coach.back_down_in', RATS_WORDS) }),
  /* ── B. The first hunt, the bar while it fights ────────────────────── */
  step('bar_intro', 'Action Bar',
    'Press a slot to change what it does.',
    'action_bar', READ, { knowledge: true, gotIt: true, when: [LESSON, { kind: 'untaught', card: 'cellar_end' }] }),
  /* WHY IT WAITS (designer 2026-11-05, lane/d-caster-first-fights): a default bar no longer reaches 'Spell Runes', so a caster
     would lose the lesson about what a cast costs and why a slot waits. It sits on a real slot, the one the bar marks (src/shell/slot-waits.js).
     A bar with no slot waiting on a count (a tank, a melee weapon) passes it by; a bow meets it on Flame Volley's slot since its default set
     casts it (2+ in its area; the balance audit's fix 7, 2026-11-19). */
  step('why_it_waits', 'Queued Slots',
    'Press the waiting slot to change when it fires.',
    'action_bar', READ, { knowledge: true, gotIt: true, when: [LESSON, { kind: 'slot_waits' }, { kind: 'untaught', card: 'cellar_end' }] }),
  /* A slot the hero picked Carried runes only for, with none left: no default bar reaches it (every default rune spell names its store rune). */
  step('spell_runes', 'Spell Runes',
    'Press the crossed-out spell and pick the store\'s rune.',
    'action_bar', orGotIt({ kind: 'rune_ready' }), { gotIt: true, when: [LESSON, { kind: 'rune_struck' }], hooks: ['[data-hs-win="configure-action"] [data-store="{store}"]'] }),
  step('food_when', 'Food Timing',
    'Press the food slot and set the HP threshold for eating.',
    'action_bar', orGotIt({ kind: 'food_cond' }), { gotIt: true, when: [SPENDING_FOOD, { kind: 'food_slot' }], hooks: ['[data-hs-win="configure-action"] [data-cond="0"] [data-x="dec"]'] }),
  /* NOT A LESSON OF THE THICKET'S ALONE (playtest loop 3, 2026-12-20): a four in the Sewer never met it, and bought food over 146 free Shrimp) */
  /* Was "Order matters": the lesson is what it costs, not slot arithmetic (first-hour play 2026-10-31). */
  step('food_order', 'Food Priority',
    'Place carried food ahead of store food on the Action Bar.',
    'action_bar', orGotIt({ kind: 'food_order' }), { gotIt: true, reactive: true, when: [HUNTING, SPENDING_FOOD, { kind: 'food_order_bad' }], hooks: ['[data-hs-win="configure-action"] [data-cond="0"] [data-x="dec"]'] }),
  /* A SPELL IS A CHOICE (designer 2026-10-29, lane/a-starter-bars; 2026-11-05 for the bow and the axes): a melee hero's default bar
     holds no rune spell (Flame Strike and Rend each measured against the first grounds, rule-subjects.js; the bow's holds Flame Volley
     since the balance audit's fix 7, 2026-11-19, so a bow, like a caster, is offered nothing here), so the hero
     would meet neither 'Spell Runes' nor 'Rune Making' (Tyler 2026-10-25: the tutorial teaches spells and their runes).
     Here a bar with no rune spell is offered one of its own style: what it adds, what each cast costs, and the store rune to
     pick, on the real controls. Adding it or Got it finishes it; a hero who adds it with no rune met 'Spell Runes'. */
  step('first_spell', 'Add a Spell',
    'Press an empty slot, then Spells.',
    'action_bar', { kind: 'any', of: [READ, { kind: 'rune_spell_on' }] }, { gotIt: true, when: [HUNTING, FIRST_BEHIND, { kind: 'rune_spell_none' }],
      /* deepest first: the first on screen is ringed (launcher.js ringPlan), so the ring walks tab -> spell -> rune */
      hooks: ['[data-hs-win="configure-action"] [data-store="{store}"]', '[data-hs-win="configure-action"] [data-x="pick"][data-id="{spell}"]',
        '[data-hs-win="configure-action"] [data-x="tab"][data-tab="spells"]'] }),
  /* THE HELP PAGE, POINTED AT (the panel: "the best thing you've written, buried behind a gear icon"). */
  step('help_page', 'Help',
    'Open Settings and go to Help to read how the game works.',
    'settings', READ, { knowledge: true, gotIt: true, when: [HUNTING, FIRST_BEHIND], hooks: ['[data-hs-win="settings"] .st-tab[data-cat="help"]'] }),
  /* WHILE HER COUNT RUNS the wait has a goal, and 'Next Hunting Ground' keeps for the second trip (the designer's beat sheet). It also holds the
     chain: the cards after it speak of Level 5 and the Thicket. */
  step('rats_count', t('coach.rats_count_title'), t('coach.rats_count', RATS_WORDS),
    'world', { kind: 'tally_idle', task: RATS.id }, { when: [HUNTING, { kind: 'not_elsewhere', hunt: CELLAR }] }),
  step('earn_the_thicket', 'Next Hunting Ground',
    /* The wait is the hook, so the card leads with it: you don't have to watch. Back from Tamsin's pay it is the invitation itself (SAY). */
    BROOK,
    'hud_vitals', FIRST_OPEN, { hooks: ['[data-coach-hook="stamina"]'] }),
  /* ONE SCRIPT, GATED BY LEVEL (QA pass 16 B, 12-targets 24.2: at Level 2 the card said "Hunt here to Level 5", Got it hid it, and the next card
     up said "Leave the hunt"; back in town at Level 3 "Into the Thicket" stood beside Hunts' "2 Levels under"). A card that sends the hero on
     waits for the Level that opens the way: the leave for the Sewer's floor, Tamsin's wolves and the Thicket for the Thicket's. */
  step('leave_cellar', 'Return to Town',
    t('coach.leave_cellar'),
    'hunt_topbar', { kind: 'ended', reason: 'left' }, { holdOpen: true, when: [FIRST_OPEN] }),
  /* ── C. The first return: sell or keep, cook, styles, Blessings before danger, Tamsin ── */
  /* Blessings first on the way back: they are one press and the next ground is where a hero can die (the panel: "Before the
     wolves" came after the wolves). */
  /* ONLY WHERE A HERO CAN DIE (RD-Q3 a, Tyler 2026-11-22: Careful and Steady fall back before a death, only Bold dies; lane/first-hour-rewrite):
     a party on Steady never needs it, so the card waits for Bold or a death on record. */
  step('bless', t('coach.bless_title'),
    t('coach.bless'),
    'services', orGotIt({ kind: 'blessed' }), { gotIt: true, when: [IN_TOWN, { kind: 'level_at', at: HUNT_INDEX[FIRST].band[0] }, { kind: 'can_die' }, { kind: 'below_free' }],
      inWindow: 'Press Bless.', hooks: TO_BLESS }),
  /* FINISHED BY THE SERVER, NEVER BY A READ (retention dive 2026-11-20: Got it on it meant never again, and junk comes back every hunt): a sale or the
     Thicket finishes it; Got it hides it for this visit only (src/shell/launcher.js visitOf), so it never walls and comes back on the next return. */
  step('sell_loot', 'Sell Junk',
    'Open the Shop and press Sell All Junk.',
    'shop', { kind: 'any', of: [{ kind: 'loot_sold' }, FIRST_BEHIND] },
    { when: [IN_TOWN, { kind: 'sellable' }], inWindow: 'Press Sell, then Sell All Junk.',
      /* the hunt summary's Back in town Sell row while that card shows (the card rings the row, never the summary's gold press), then the Shop's way */
      hooks: ['[data-hs-win="hunt-summary"] [data-hs-act="town"][data-step="sell"]',
        '[data-hs-win="shop"] .hw-tab[data-tab="sell"]', '[data-hs-win="shop"] [data-hs-act="sell-loot"]', '[data-hs-win="shop"] [data-coach-hook="sell-confirm"]'] }),
  /* HOME FROM THE CELLAR, IN ORDER (Tyler 2026-12-19: equip the gear, add to the bar, recruit, then the harder ground, each explained). Tamsin
     pays by herself on the way home (the hunt summary says so); Equip upgrades and Sell junk (above) lead while there is gear to wear or junk to sell; then the bar,
     the recruits and what each is for, and the party's ground. Each is one press away from done and never a wall (Got it). */
  /* ...and on in the Sewer until it is read (playtest loop 3, 2026-12-20: two hours without knowing it had Mend). Neither this nor the rune spell's card is
     `knowledge`: a company of four recruits read as an account that knew the game already. A bar card taught to one hero is taught to the account (account-coach.js) */
  step('add_skill', t('coach.add_skill_title'), t('coach.add_skill_any'),
    'action_bar', READ, { reactive: true, gotIt: true,
      when: [{ kind: 'been', hunt: CELLAR }, { kind: 'level_at', at: RECRUITS.atLevel, below: RECRUITS.atLevel + 3 }, { kind: 'any', of: [{ kind: 'unvisited', hunt: FIRST }, { kind: 'in_hunt', hunt: FIRST }] }] }),
  step('recruit_town', t('coach.recruit_town_title'), t('coach.recruit_town', { count: RECRUITS.count }),
    'characters', orGotIt({ atLeast: 2, kind: 'heroes' }), { reactive: true, gotIt: true, when: [IN_TOWN, { kind: 'recruits_ready' }],
      hooks: ['.char-tool.is-all', '[data-hs-act="recruit-go"]'] }),
  /* One decision, not a form (panel 2026-11-01: a 14-dropdown list at hour one, "I don't know what I don't need yet"): after the
     Thicket the bag knows what piles up, and a plan once set is kept for every hunt after (the first principle). */
  step('loot_rules', 'Loot Rules',
    'Open Inventory, go to Hunt Loot and set one item to Sell.',
    'inventory', { kind: 'any', asks: true, of: [READ, { kind: 'loot_rule' }] },
    { knowledge: true, gotIt: true, when: [IN_TOWN, FIRST_BEHIND], inWindow: 'Open the Hunt Loot tab and set one item to Sell.',
      /* ?ui=iron: More, then Loot Rules (its words: launcher-coach.js); today's window has neither, and its tab is the other's in a hunt alone */
      hooks: ['[data-hs-win="inventory"] .iv-more > summary', '[data-hs-win="inventory"] .hw-tab[data-tab="hunt"]', '[data-hs-win="inventory"] .iv-more[open] .iv-rules',
        '[data-hs-win="inventory"] [data-rule-item][data-coin]'] }),
  /* THE KIT'S SHRIMP ARE A JOB (09-crafting 4.17): its 146 are the one try this card asks for (lane/job-input-ratio). Only once the day's stamina
     is low (playtest loop 7: with 10 h left, the job kept the whole party in town 8 minutes) */
  step('cook_catch', 'Cook the Catch',
    'Open Work, go to Jobs and start Cook Shrimp.',
    /* a job started finishes it too (audit 2026-11-29 R-02: Cooking XP lands only at the job's settle, so the card asked again for days over a running job) */
    'crafting', { kind: 'any', asks: true, of: [READ, { kind: 'trade_xp', trade: 'cooking' }, { kind: 'job_open' }] }, { gotIt: true, when: [IN_TOWN, FIRST_BEHIND, { kind: 'stamina_low' }], ring: { job: 'meal_b0' },
      inWindow: 'Press Jobs, then Start on Cook Shrimp.' }),
  step('tamsins_task', 'Tamsin\'s Next Task',
    TAMSIN_WAY,
    'tally', orGotIt({ kind: 'tally_taken', task: WOLVES.id }), { gotIt: true, when: [IN_TOWN, THICKET_OPEN], ring: { task: WOLVES.id } }),
  step('into_the_thicket', 'Into the Thicket',
    'Open Hunts, pick ' + HUNT_INDEX[THICKET].name + ' and press Enter.',
    'hunt_picker', { kind: 'enter', hunt: THICKET },
    { inWindow: 'Press Enter on ' + HUNT_INDEX[THICKET].name + '.', when: [THICKET_OPEN, { kind: 'not_climbing' }] }),
  /* ── D / E. The second hunt and the second return ─────────────────── */
  /* Waits for the Thicket's floor too: a hero in town between the Sewer's Level and it was told to kill wolves it can't meet yet (2026-12-22). */
  /* Done when Tamsin pays, or once the hero hunts PAST the Thicket (#58, Andy: the wolves still held, out of the
     Sewer the card sent him back to the Thicket; the tally on screen still counts them and she still pays). */
  step('tamsin_pays', 'Payment in Town', wolvesWait(),
    'world', { kind: 'any', of: [{ kind: 'ladder_done' }, { kind: 'been', hunt: WOLVES.hunt, past: true }] }, { when: [THICKET_OPEN, { kind: 'not_elsewhere', hunt: WOLVES.hunt }] }),
  step('save_setup', 'Save Setup',
    'Press Setup on the Action Bar, then New Setup, then Save.',
    'hunt_prep', { kind: 'setup_saved' }, { when: [IN_TOWN, { kind: 'bar_saved' }, { kind: 'been', hunt: THICKET }],
      inWindow: 'Press New setup, name it, then Save.',
      /* ?ui=iron: the bar's door to Loadouts stands under Combat Rules, then under the loadout's name (its words: key-words.js) */
      hooks: ['.hi-key[data-x="hb.controls"]', '.hi-pop.is-preset > .hi-pop-go', '[data-hs-act="setups"]', '[data-hs-win="hunt-prep"] [data-coach-hook="setup-save"]'] }),
  /* ── F. Day one: each waits for the chain, then starts on its own fact ── */
  step('harvest_juice', 'Turnips Ready',
    'Harvest the turnips on the Farm, then press them into juice in Work.',
    'farm', { kind: 'juice_made' }, { reactive: true, dayOne: true, when: [IN_TOWN, { kind: 'turnips' }] }),
  step('juice_slot', 'Turnip Juice',
    'Put Turnip Juice in a slot before store juice.',
    'action_bar', { kind: 'drink_slot', item: 'turnip_juice' }, { reactive: true, dayOne: true,
      when: [{ kind: 'any', of: [{ kind: 'stored_item', item: 'turnip_juice' }, { kind: 'carries', item: 'turnip_juice' }] }, { kind: 'any', of: [{ kind: 'stored_item', item: 'turnip_juice' }, { kind: 'bought_drinks', n: JUICE_BOUGHT }] }] }),
  /* (KLAPPA'S KLUB DROPS since the bench cut: a Gray Wolf Pup's Scarce row in the Thicket, worn by the Equip upgrades card like any drop) */
  /* GOLD WITH NOWHERE TO GO (designer's 10-31 pass ruled it a FIX; blind panel 11-03, hour 11, 15k banked: "nothing says what's next"): What next carries it in a line, but What next only
     speaks with every window shut and no card up, and a return lands on the Hunt summary. So once the purse is a real start on the next hero, one card names what exists at the server's
     prices; the summary's Next opens the House. Read once: the What next line keeps saying it. */
  step('purse_goal', 'Spending Gold',
    t('coach.purse_goal'),
    'house', READ, { reactive: true, knowledge: true, gotIt: true, when: [IN_TOWN, { kind: 'purse_saving_hero' }] }),
  /* THE DAY-ONE TOWN CARDS WAIT FOR THE FIRST STAMINA END (plan L08, retention R3: a lone hero sent to the rocks at Level 7 left the hunt,
     and the job never ended): they speak when the latest hunt ended on stamina, when a town job costs the hunt nothing, and the home card
     sets the job's count (SAY.home: the material still short, then the hero waits in town). */
  /* ...or once a company hero has cooked (party_cooked; Back to your party comes first while the party still hunts) */
  step('home', 'First House',
    'Gather logs and ore for the first house.',
    'house', { kind: 'home_owned' }, { reactive: true, dayOne: true, when: [IN_TOWN, { kind: 'level_at', at: DAY_ONE_LEVEL }, { kind: 'any', of: [{ kind: 'stamina_ended' }, { kind: 'party_cooked' }] }, { kind: 'home_unowned' }] }),
  step('own_runes', 'Rune Making',
    'Open Work and start Mine Rune Essence to make runes.',
    'crafting', { kind: 'rune_owned' }, { reactive: true, dayOne: true, when: [IN_TOWN, { kind: 'level_at', at: DAY_ONE_LEVEL }, { kind: 'stamina_ended' }, { kind: 'rune_unowned' }] }),
  /* NO CARD FOR A DROP (the designer, 09-crafting 4.18 calls 3 and 4, re-ruling 4.13's "point at the drop" for a card): a card rings a control the player
     presses now, and a Rare has none. The Path's Level 8 line and the Thicket's drop list name the Graypelt Cloak (a Gray Wolf's
     Rare row), and the Equip upgrades card puts it on. */
  step('bless_paid', 'Paid Blessings',
    t('coach.bless'),
    'services', { kind: 'any', of: [{ kind: 'blessed' }, READ] }, { reactive: true, gotIt: true, when: [IN_TOWN, { kind: 'can_die' }, { kind: 'at_free' }, { kind: 'unblessed' }],
      hooks: TO_BLESS }),
  /* THE WEIGHHOUSE AT LEVEL 5 (market release 1, 2026-12-20): past the first hour (coach-rest.js FIRST_HOUR_BELOW), as the first Rares land */
  step('weighhouse', 'The Weighhouse',
    'Players buy and sell here. A Wanted from another player pays more than the shop.',
    'market', READ, { reactive: true, knowledge: true, gotIt: true, when: [IN_TOWN, { kind: 'market_open', below: WANT_BELOW }] }),
  step('roll_of_honor', 'Leaderboards',
    'Press Leaderboards to see current ranks.',
    'honor', READ, { reactive: true, knowledge: true, gotIt: true, when: [IN_TOWN, { kind: 'level_at', at: ROLL_LEVEL, below: WANT_BELOW }] }),
  /* THE GREAT HEARTH (playtest loop 5: luck at 0 for 12 hunted hours over 337 Bones, its window never opened): once, with a fire's worth of Remains
     in the bag and the fire out. Finished by its Got it or a fire with any height (the server's). */
  step('great_hearth', t('coach.hearth_title'), t('coach.hearth'),
    'hearth', orGotIt({ kind: 'hearth_lit' }), { reactive: true, gotIt: true, when: [IN_TOWN, { kind: 'hearth_cold', held: HEARTH_HELD }], inWindow: t('coach.hearth_in') }),
  /* THE BURNING TOWER (QA gate 2026-11-17: it opened only by clicking the Hearth): once, at TOWER_LEVEL, while the server offers it. Finished by
     its Got it or by a floor on the hero's record (the server's best). Once for the ACCOUNT (its taught list), never a `knowledge` card: a four
     levels together, so "another hero past Level 5" passed it by on every hero at 10 (QA pass 16 B, 12-targets 24.2). */
  step('burning_tower', t('coach.tower_title'), t('coach.tower'),
    'tower', orGotIt({ kind: 'tower_climbed' }), { reactive: true, gotIt: true,
      when: [IN_TOWN, { kind: 'level_at', at: TOWER_LEVEL }, { kind: 'tower_open' }] }),
]);

/* The kinds the SERVER finishes on its own (no press of the player's): the shell keeps such a card up long enough
   to read before the next one replaces it (src/shell/launcher.js heldCard). Only the first-minute cards: a card the
   shell held for its reading time would otherwise replay when a reactive card interrupts the chain. */
export const AUTO_KINDS = Object.freeze(['kills', 'level', 'pull']);
const SLOT_TOKEN = /\{slot:([a-z0-9_]+)\}/g;
const START_FOOD_PCT = (START_BAR.find((s) => s.id === 'd_food') || { conditions: [{ value: null }] }).conditions[0].value;

/* ── THE BAR, READ AS THE ENGINE READS IT ─────────────────────────────────
   A slot here is the facts' shape ({ type, id, store, conditions, enabled, usable, count }). */
const isFood = (s) => !!s && s.type === 'consume' && !!CONSUMABLES[s.id] && CONSUMABLES[s.id].kind === 'food';
const isDrink = (s) => !!s && s.type === 'consume' && !!CONSUMABLES[s.id] && CONSUMABLES[s.id].kind === 'drink';
const isStore = (s) => !!s && s.type === 'consume' && !!BASIC_INDEX[s.id];
const ownFood = (s) => isFood(s) && !isStore(s);
const on = (s) => !!s && s.enabled !== false;
const BAR_SLOTS = ACTION_SET_LIMITS.slots;
const runeSpell = (s) => on(s) && s.type === 'ability' && !!ABILITIES[s.id] && !!ABILITIES[s.id].rune;
/* The slot's first "my HP / my mana below N%" test (what Configure action's − and + move), or null. */
const below = (s, metric) => {
  const c = s && Array.isArray(s.conditions) ? s.conditions.find((x) => x && x.metric === metric && (x.op === 'lt' || x.op === 'lte') && Number.isFinite(x.value)) : null;
  return c ? c.value : null;
};
const hpBelow = (s) => below(s, 'self_hp_pct');
/* A spell slot the SERVER struck for its rune: on, of the worn weapon's discipline, active, needing a rune, and
   `usable: false` (hr_hunt_settings_view: no rune it can cast where the engine spends it, and no store rune named on the slot). */
function struckSpell(f) {
  if (!Array.isArray(f.slots)) return -1;
  return f.slots.findIndex((s) => on(s) && s.type === 'ability' && s.usable === false && !!ABILITIES[s.id] && ABILITIES[s.id].active
    && !!ABILITIES[s.id].rune && (!f.discipline || ABILITIES[s.id].disciplines.includes(f.discipline)));
}
/* A TEST ON A COUNT A SLOT WAITS FOR: 2 or more monsters in its area, or 2 or more heroes hurt (what the bar marks, src/shell/slot-waits.js MARKS), or null. */
const countWait = (s) => (s && Array.isArray(s.conditions)
  && s.conditions.find((c) => c && ['enemies_in_aoe', 'allies_below'].includes(c.metric) && c.op === 'gte' && Number.isInteger(c.value) && c.value > 1)) || null;
/* A move behind a skill level (abilities.js `unlock`, the area moves) the server's skills do not reach yet; unknown skills read as locked (fail safe).
   Such a slot waits for the LEVEL, not for its count (a new Ranger's Raking Shot waits for Ranged 10), so the count card is not its story. */
const underUnlock = (f, row) => !!row.unlock && !(skillLevelFromXp(abilitySkill(row), xpIn(f, abilitySkill(row)) ?? -1) >= row.unlock);
/* The first slot that can fire but waits on such a count, or -1: on, not struck, not under its unlock, of the worn weapon's discipline. */
const waitingSlot = (f) => (Array.isArray(f.slots) ? f.slots.findIndex((s) => on(s) && s.type === 'ability' && s.usable !== false && !!ABILITIES[s.id]
  && (!f.discipline || ABILITIES[s.id].disciplines.includes(f.discipline)) && !underUnlock(f, ABILITIES[s.id]) && !!countWait(s)) : -1);
/* The first pair where a STORE food slot eats while the hero's own food would wait: it fires at a higher HP than an
   own food slot that still holds stock, or at the same HP from an earlier slot (the engine fires the first slot whose
   conditions pass, conditions.js pickSlot). Never the store's version of that very food: its slot eats the hero's own first.
   { store, own } slot indices, or null. */
function storeFirst(f) {
  if (!Array.isArray(f.slots)) return null;
  for (let o = 0; o < f.slots.length; o++) {
    const O = f.slots[o];
    if (!on(O) || !ownFood(O) || hpBelow(O) === null || O.count === 0) continue;
    for (let s = 0; s < f.slots.length; s++) {
      const S = f.slots[s];
      if (!on(S) || !isStore(S) || BASIC_INDEX[S.id].kind !== 'heal' || hpBelow(S) === null || ownVersionOf(S.id) === O.id) continue;
      if (hpBelow(S) > hpBelow(O) || (s < o && hpBelow(S) >= hpBelow(O))) return { store: s, own: o };
    }
  }
  return null;
}
/* This hunt's supplies of one kind (food or drink), as the analyzer counts them. */
const used = (f, kind, source) => (Array.isArray(f.supplies) ? f.supplies.filter((r) => CONSUMABLES[r.item] && CONSUMABLES[r.item].kind === kind
  && (!source || r.source === source) && r.count > 0) : null);
const sum = (rows) => rows.reduce((n, r) => n + r.count, 0);
/* The family of the first rune spell on the shown bar that the hero carries no rune of, or null. */
function runeless(f) {
  if (!Array.isArray(f.slots) || !f.carried) return null;
  for (const s of f.slots) {
    const a = on(s) && s.type === 'ability' ? ABILITIES[s.id] : null;
    const fam = a && a.active && a.rune && ITEMS[a.rune] ? ITEMS[a.rune].family : null;
    if (fam && !Object.keys(f.carried).some((id) => ITEMS[id] && ITEMS[id].family === fam && f.carried[id] > 0)) return { family: fam, spell: s.id };
  }
  return null;
}
/* Can this hero loose a shot? A hero who does not shoot always can. The worn ammo, or an ammo slot's item (`loaded`: the worn
   ammo), carried or with its store row behind it. */
const shotRole = (r) => shootsItem(r, { slot: 'ammo', reqSkill: 'ranged' });
function canShoot(f) {
  if (!shotRole(f.role)) return true;
  const ids = [f.ammo, ...f.slots.filter((s) => on(s) && s.type === 'attack_with_item').map((s) => (s.id === 'loaded' ? f.ammo : s.id))];
  return ids.some((id) => !!id && shootsItem(f.role, ITEMS[id]) && (f.carried[id] > 0 || (Array.isArray(f.store) && f.store.some((r) => r && r.partner === id))));
}
const heroesOn = (f) => (Array.isArray(f.roster) ? f.roster.filter((h) => h && Number.isInteger(h.slot)) : null);
/* The party's seats whose role a lesson can name (the server's seats: { name, role }), in seat order */
const SEAT_ROLES = Object.freeze(['tank', 'melee_dps', 'ranger', 'mage', 'healer']);
const sewerSeats = (f) => (Array.isArray(f.partySeats) ? f.partySeats.filter((s) => s && s.name && SEAT_ROLES.includes(s.role)) : []);
/* The account's other heroes playing and outside this hero's party (the roster's names against the server's seat names), or null while
   either is unknown. A HUNTING HERO IS ONE OF THEM (QA pass 16 B: the recruits gathered on a recruit's tab and left the first hero, out
   hunting, alone): it is invited all the same and joins at the next Start (1051-company-start.sql, the planned seat), and once planned in
   (`joins`, the server's `company` section: this hero, or a hero seated here) it is outside no more; nor is one in a friend's party (T148). */
const outsideParty = (f) => {
  const hs = heroesOn(f);
  /* a hero in no party has no seats to read: every other hero is outside it */
  const seated = Array.isArray(f.partyNames) ? f.partyNames : f.inParty === false ? [] : null;
  if (!hs || !seated) return null;
  /* a full party has no seat to bring anyone to (blind friends 2026-12-22: two players and their recruits, "Press Bring all" over a page with no such press) */
  if (seated.length >= PARTY.maxSize) return [];
  const promised = (h) => Number.isInteger(h.joins) && (h.joins === f.self || seated.includes((hs.find((x) => x.slot === h.joins) || {}).name));
  return hs.filter((h) => h.slot !== f.self && h.open === true && typeof h.hunting === 'boolean' && !!h.name && h.withFriend !== true && !seated.includes(h.name) && !promised(h));
};
/* The running hunt's place on the Danger scale ({ hunt, step, risk } from the `danger` section), or null off the scale. */
const scaleHunt = (f) => (f.danger && f.danger.playing && f.danger.playing.hunt === f.huntId && DANGER_GROUNDS[f.huntId] ? f.danger.playing : null);
/* THE FIRST RISK PICK (20-v030-the-roads.md 1.2: risk is taught at the first party ground, not before): the lowest open ground on the scale
   whose band holds the hero's Level and opens at the recruits' Level or later, or null. Derived from DANGER_GROUNDS, so a ground R10 puts on
   the scale joins by itself. */
const riskGround = (f) => Object.keys(DANGER_GROUNDS).map((id) => HUNT_INDEX[id])
  .filter((h) => !!h && h.staged !== true && h.band[0] >= RECRUITS.atLevel && f.charLevel >= h.band[0] && f.charLevel <= h.band[1])
  /* a party's is the ground the Hunts list recommends it (QA pass 11 A10, played: the card said Meadowbrook Thicket, the list the Sewer) */
  .sort((a, b) => (f.inParty ? Number(b.id === f.advised) - Number(a.id === f.advised) : 0) || a.band[0] - b.band[0])[0] || null;

/* ── WHERE THE HERO HAS BEEN (#58, Andy 10-22: the Thicket card came back every time he left the Thicket) ── */
/* The monster kinds that tell `pocket` (or a LATER pocket) has been pulled: kinds standing in a pocket
   at or after it on the route that no earlier pocket holds. The hunt section's units are the server's. */
const pulledKinds = (ground, pocket) => {
  const at = ground.route.indexOf(pocket);
  const kinds = (ps) => new Set(ps.flatMap((p) => ground.pockets[p].spawns.map((x) => x.monster)));
  const before = kinds(ground.route.slice(0, at));
  return [...kinds(ground.route.slice(at))].filter((k) => !before.has(k));
};
/* The hunts the server has seen this hero in: the open one and the `visited` record. */
const been = (facts) => [facts.huntId, ...(facts.visited instanceof Set ? facts.visited : [])].filter((h) => HUNT_INDEX[h]);
/* Is ground `h` PAST ground `hunt` on the road: a higher band floor, or the same floor and a higher top (the chain only moves forward,
   Cellar -> Sewer -> Thicket -> on). */
const past = (h, hunt) => { const a = HUNT_INDEX[h].band, b = HUNT_INDEX[hunt].band; return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]); };
/* Has the hero hunted `hunt`, or a ground past it? `past` alone asks only for a ground past it. */
const reached = (facts, hunt, onlyPast) => been(facts).some((h) => (!onlyPast && h === hunt) || past(h, hunt));
/* A skill's XP as the server said it (a skill it did not list is 0), or null when it sent no skills. */
const xpIn = (facts, skill) => (facts.skillXp ? Number(facts.skillXp[skill]) || 0 : null);
/* A trade's XP, the company's, as the server said it (trade_jobs.trades), or null when it sent none. */
const tradeXpIn = (facts, trade) => (facts.tradeXp ? Number(facts.tradeXp[trade]) || 0 : null);
const known = (v, fn) => (v === null || v === undefined ? null : fn(v));
/* Tamsin's tasks this hero holds or was paid for in the last day (the server's `tally` section), or null when the facts carry no rows. */
const tallyTasks = (f) => (f.tally && f.tally.tasks ? [...Object.keys(f.tally.tasks), ...(f.tally.paidTasks || [])].filter((id) => tallyTask(id)) : null);
const taskFloor = (id) => HUNT_INDEX[tallyTask(id).hunt].band[0];

/* ── THE FACT KINDS: (params, facts, { openedIn, id }) -> true | false | null (the server has not said). In a card's
   `when` null is "not met" (a trigger the coach cannot see does not fire); in its `done` null is "done" (the coach
   never asks for something it cannot see happen). ── */
const FACTS = Object.freeze({
  /* where the hero is and has been */
  lesson_time: (p, f) => f.charLevel < HUNT_INDEX[p.hunt].band[0] || reached(f, p.hunt),
  /* a shooter with nothing it can loose (the engine's own rule, core/hunt/damage.js pickShot); unknown until the worn set is sent */
  no_shot: (p, f) => (f.ammo === undefined || !Array.isArray(f.slots) || !f.carried ? null : !canShoot(f)),
  shot_ready: (p, f) => (f.ammo === undefined || !Array.isArray(f.slots) || !f.carried ? null : canShoot(f)),
  hunting: (p, f) => !!f.huntId,
  /* not the hunt the player has just come back to (the shell's `back`, away-recap.js): nobody watched what happened in it */
  fresh_hunt: (p, f) => !f.back || f.back !== f.sessionId,
  in_town: (p, f) => !f.huntId,
  in_hunt: (p, f) => f.huntId === p.hunt,
  /* no kill yet (Level XP comes from kills only) */
  unhunted: (p, f) => f.levelXp === 0,
  enter: (p, f) => reached(f, p.hunt) || (p.hunt === CELLAR && f.levelXp > 0),
  /* `past: true`: only a ground past `hunt` counts */
  been: (p, f) => reached(f, p.hunt, p.past === true),
  not_in: (p, f) => f.huntId !== p.hunt,
  not_elsewhere: (p, f) => !f.huntId || f.huntId === p.hunt,
  not_climbing: (p, f) => !runRulesOf(f.huntId),   // a card that sends the hero to a ground waits for the end of a Burning Tower climb or a Catacomb wing
  /* out of that hunt now, or already hunting past it (back in it later is not a step back) */
  ended: (p, f, c) => f.huntId !== c.openedIn || (!!c.openedIn && reached(f, c.openedIn, true)),
  hunt_age: (p, f) => (!f.huntId || !HUNT_INDEX[f.huntId] || !past(f.huntId, p.past) ? false : known(f.huntMs, (ms) => ms >= p.min)),
  pull: (p, f) => {
    const g = HUNT_GROUNDS[p.ground];
    return (f.huntId === g.hunt && pulledKinds(g, p.pocket).some((k) => f.unitKinds && f.unitKinds.has(k))) || reached(f, g.hunt, true);
  },
  /* Level and kills (Level XP comes from kills only, so > 0 means a kill landed) */
  kills: (p, f) => f.levelXp > 0,
  level: (p, f) => f.charLevel >= 2,
  level_at: (p, f) => f.charLevel >= p.at && (!p.below || f.charLevel < p.below),
  /* every seat of this hero's party under Level `below` (the server's `partyTop`; friends playthrough 2026-12-13 F6: no tip to a greyed Enter). Out of a party: true */
  party_under: (p, f) => !Number.isInteger(f.partyTop) || f.partyTop < p.below,
  /* the Weighhouse trades with this hero by either of the server's routes: its Level, or its best bench skill as the server sent it (a bench
     not sent opens nothing: never "open" on a guess) */
  market_open: (p, f) => (f.charLevel >= WEIGHHOUSE_LEVEL || (Number.isInteger(f.benchLevel) && f.benchLevel >= WEIGHHOUSE_BENCH)) && (!p.below || f.charLevel < p.below),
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
  skill_xp: (p, f) => known(xpIn(f, p.skill), (xp) => xp > 0),
  trade_xp: (p, f) => known(tradeXpIn(f, p.trade), (xp) => xp > 0),
  /* the hero's trade job as the server's `trade_jobs` section states it (f.job: false = none, null = not sent): one runs, one is done, none */
  job_open: (p, f) => !!f.job,
  job_due: (p, f) => !!f.job && f.job.due === true,
  job_idle: (p, f) => known(f.job, (j) => j === false),
  turnips: (p, f) => (f.land == null && f.bag == null ? null : !!(f.land && f.land.ready && f.land.ready.turnip > 0) || !!(f.bag && f.bag.turnip > 0)),
  /* made: juice in the bag, or own juice drunk (QA pass 14: the start bar names Turnip Juice, so a saved bar holding it says nothing made) */
  juice_made: (p, f) => (f.bag == null ? null : f.bag.turnip_juice > 0 || (f.bank || {}).turnip_juice > 0 || (used(f, 'drink', 'own') || []).some((r) => r.item === 'turnip_juice')),
  home_unowned: (p, f) => known(f.home, (h) => !h.owned && !!h.next),
  home_owned: (p, f) => known(f.home, (h) => h.owned),
  /* Tamsin */
  /* Taken: this task or one on a ground at or past its own is held or was paid (her Cellar rats are not her wolves: the wolves' card still asks). */
  tally_taken: (p, f) => {
    const tl = f.tally, mine = tallyTasks(f);
    if (!tl) return true;
    return (mine ? mine.some((id) => taskFloor(id) >= taskFloor(p.task)) : tl.held > 0 || tl.paid > 0) || (tl.weight === true && reached(f, tallyTask(p.task).hunt));
  },
  /* the held task's count, the server's: done and waiting for the pay, or nothing left to count (not held, or done) */
  tally_counted: (p, f) => known(f.tally && f.tally.tasks, (ts) => !!ts[p.task] && ts[p.task].done === true),
  tally_idle: (p, f) => known(f.tally && f.tally.tasks, (ts) => !ts[p.task] || ts[p.task].done === true),
  /* the ladder: last rung paid, or none held nor paid after the Thicket */
  ladder_done: (p, f) => {
    const tl = f.tally;
    if (!tl) return true;
    if (!tl.tasks || !tl.paidTasks) return tl.paid > 0 || tl.held === 0;
    if (tl.paidTasks.includes(LAST_RUNG.id)) return true;
    if (THICKET_LADDER.some((r) => tl.tasks[r.id] || tl.paidTasks.includes(r.id))) return false;
    return reached(f, THICKET);
  },
  tally_paid_for: (p, f) => known(f.tally && f.tally.paidTasks, (ps) => ps.includes(p.task)),
  /* the bar: what the server shows, what it stored, what it struck */
  rune_struck: (p, f) => (Array.isArray(f.slots) ? struckSpell(f) >= 0 : null),
  rune_ready: (p, f) => (Array.isArray(f.slots) ? struckSpell(f) < 0 : null),
  slot_waits: (p, f) => (Array.isArray(f.slots) ? waitingSlot(f) >= 0 : null),
  rune_spell_none: (p, f) => (Array.isArray(f.slots) ? !f.slots.some(runeSpell) : null),
  rune_spell_on: (p, f) => (Array.isArray(f.slots) ? f.slots.some(runeSpell) : null),
  food_slot: (p, f) => (Array.isArray(f.slots) ? f.slots.some((s) => on(s) && ownFood(s) && hpBelow(s) !== null) : null),
  /* the player SAVED an own food slot at an HP of their own: the stored bar, never the shown start bar, and never a
     whole-bar restatement of the kit's 60% (any Save restates every slot: "Tell your hero when" finished unseen) */
  food_cond: (p, f) => (Array.isArray(f.stored) ? f.stored.some((s) => ownFood(s) && hpBelow(s) !== null && hpBelow(s) !== START_FOOD_PCT) : null),
  food_order_bad: (p, f) => (Array.isArray(f.slots) ? storeFirst(f) !== null : null),
  food_order: (p, f) => (Array.isArray(f.slots) ? storeFirst(f) === null : null),
  bar_saved: (p, f) => (Array.isArray(f.stored) ? f.stored.some(Boolean) : null),
  /* the bar the hero RUNS drinks its own `item` before it buys one: the start bar does (1125-drink-own-first.sql), and a slot of the store's version */
  drink_slot: (p, f) => {
    if (!Array.isArray(f.slots)) return null;
    const own = slotOf(f, (s) => isDrink(s) && s.id === p.item), st = slotOf(f, (s) => isDrink(s) && isStore(s));
    return st >= 0 && ownVersionOf(f.slots[st].id) === p.item && !f.slots.some((s) => s && s.id === p.item && !on(s)) ? true : own >= 0 && (st < 0 || own < st);
  },
  carries: (p, f) => known(f.carried, (c) => c[p.item] >= (p.n || 1)),
  stored_item: (p, f) => known(f.bank, (b) => b[p.item] >= (p.n || 1)), // in Storage, where a job's goods land (playtest loop 12)
  rune_unowned: (p, f) => (Array.isArray(f.slots) && f.carried ? runeless(f) !== null : null),
  rune_owned: (p, f) => (Array.isArray(f.slots) && f.carried ? runeless(f) === null : null),
  target_changed: (p, f) => (f.targetMode && ROLE_DEFAULTS[f.role] ? f.targetMode !== ROLE_DEFAULTS[f.role].tmode : null),
  distance_changed: (p, f) => (Number.isInteger(f.distance) && ROLE_DEFAULTS[f.role] ? f.distance !== ROLE_DEFAULTS[f.role].dist : null),
  stance_changed: (p, f) => (f.stance && ROLE_DEFAULTS[f.role] ? f.stance !== ROLE_DEFAULTS[f.role].stance : null),
  stance_defensive: (p, f) => (f.stance ? f.stance === 'defensive' : null),
  /* this hunt, as the analyzer counts it */
  drank: (p, f) => known(used(f, 'drink'), (r) => r.length > 0),
  bought_drinks: (p, f) => known(used(f, 'drink', 'store'), (r) => sum(r) >= p.n),
  eaten_at_least: (p, f) => known(used(f, 'food'), (r) => sum(r) >= p.n),
  eating_fast: (p, f) => known(used(f, 'food'), (r) => sum(r) >= p.n && sum(r) * 3600000 >= p.perHour * (f.huntMs || 0)),
  /* an own food this hunt eats (p.n meals at least) runs out inside p.min minutes at the hunt's rate: what is carried over meals a ms */
  food_low: (p, f) => (!f.carried ? null : known(used(f, 'food', 'own'), (r) => f.huntMs > 0 && r.some((x) => x.count >= p.n && (f.carried[x.item] || 0) * f.huntMs < p.min * 60000 * x.count))),
  stamina_low: (p, f) => known(f.staminaMs, (ms) => ms <= STAMINA_LOW_MIN * 60000),
  /* the bag, loot and gear */
  sellable: (p, f) => known(f.sellable, (n) => n > 0),
  loot_sold: (p, f) => known(f.sellable, (n) => n === 0),
  loot_rule: (p, f) => known(f.lootRules, (r) => Object.values(r).some((v) => v === 'sell' || v === 'deposit')),
  weapon_changed: (p, f) => known(f.weapon, (w) => w !== START_EQUIPMENT.weapon),
  wields: (p, f) => (f.weapon === undefined ? null : f.weapon === p.item),
  /* worn armor or a shield, the pieces Defense trains in (core/vitals.js wearsArmour over the server's worn set) */
  armoured: (p, f) => known(f.armoured, (a) => a === true),
  /* another card the player has read (Got it, or on screen long enough) */
  card_read: (p, f) => (f.read instanceof Set ? f.read.has(p.card) : null),
  unarmoured: (p, f) => known(f.armoured, (a) => a === false),
  upgrades: (p, f) => known(f.upgrades, (u) => u.length > 0),
  upgrades_none: (p, f) => known(f.upgrades, (u) => u.length === 0),
  bag_full: (p, f) => (f.stacks == null || !f.bagCap ? null : f.stacks >= Math.ceil(f.bagCap * BAG_NEAR_FULL)),
  stored_stack: (p, f) => known(f.bankStacks, (n) => n > 0),
  setup_saved: (p, f) => known(f.presets, (n) => n > 0),
  /* death and Blessings (the server's section: held, its free limit and its prices) */
  /* ...never a death its mode took nothing for (the Tower spits you out: session-modes.js deathLossPm 0), which a Blessing has nothing to cut */
  died: (p, f) => !f.huntId && f.endReason === 'died' && f.freeDeath !== true,
  /* the latest hunt ended because stamina ran out (the server's end reason): the moment a town job costs the hunt nothing (plan L08) */
  stamina_ended: (p, f) => !f.huntId && f.endReason === 'stamina',
  /* the server offers the Burning Tower (its section, the burning_tower switch); climbed: a floor on its record */
  /* the Great Hearth: its fire out with `held` Remains or more in this hero's bag; any height (null: no section) */
  hearth_cold: (p, f) => known(f.hearth, (h) => h.height === 0 && h.held >= p.held),
  hearth_lit: (p, f) => known(f.hearth, (h) => h.height > 0),
  tower_open: (p, f) => f.towerBest !== null && f.towerBest !== undefined,
  tower_climbed: (p, f) => known(f.towerBest, (b) => b > 0),
  blessed: (p, f) => known(f.blessings, (b) => b.held >= b.of),
  unblessed: (p, f) => known(f.blessings, (b) => b.held < b.of),
  below_free: (p, f) => known(f.blessings, (b) => Number.isInteger(b.freeUntil) && f.charLevel < b.freeUntil),
  at_free: (p, f) => known(f.blessings, (b) => Number.isInteger(b.freeUntil) && f.charLevel >= b.freeUntil),
  /* the purse holds the price of the next hero slot the server offers; none on offer: never (unknown until the account's offer is read) */
  /* The purse is a real start on the next hero (the What next line's own share): at 400,000 gp for the second (Tyler 2026-11-20) that is 200,000 gp; the first house speaks until then (lane/c-slots-lower). */
  purse_saving_hero: (p, f) => (Number.isSafeInteger(f.gold) && Number.isInteger(f.slotsOwned) ? Number.isSafeInteger(f.slotCost) && f.slotCost > 0 && f.gold >= f.slotCost * SAVING_FROM : null),
  /* the server's recruit press is ready (the `recruits` section, tutorial-sections.js recruitFact): no section reads as no press, never a guess */
  recruits_ready: (p, f) => (f.recruits === undefined ? null : !!f.recruits && f.recruits.ready === true),
  /* more than one hero (the account's roster, from the shell) */
  heroes: (p, f) => known(heroesOn(f), (h) => h.length >= p.atLeast),
  own_hero_in_town: (p, f) => known(heroesOn(f), (h) => h.some((x) => x.slot !== f.self && x.open === true && x.hunting === false)),
  /* this hero sits in a party and the company has cooked (the first town job done, lane/work-discovery): the House is the next thing town work builds */
  party_cooked: (p, f) => (f.inParty !== true ? false : known(tradeXpIn(f, 'cooking'), (xp) => xp > 0)),
  /* another of the account's heroes is hunting now (the roster's): the party this hero left hunts on without it (lane/work-discovery) */
  /* ...on `hunt` when it names one (QA blind 12-11: "Back to your party: Hunts → The Sewer" while the party hunted Wickstead) */
  own_hero_hunting: (p, f) => known(heroesOn(f), (h) => h.some((x) => x.slot !== f.self && x.hunting === true && (!p.hunt || x.huntId === p.hunt))),
  partied: (p, f) => f.inParty === true || f.partied === true,
  below_met: (p, f) => f.inParty !== true || f.charLevel < HUNT_INDEX[p.hunt].band[0] || reached(f, p.hunt), // no party waits on its first `hunt`: go_below stands before the weapon lesson
  /* in a party of 2+ now (the server's seats) */
  in_party: (p, f) => f.inParty === true,
  /* A LESSON'S MOMENT (the Cellar's run): alone in `hunt`, and its own start on the hunt's clock has come or the lesson before it (`after`) is read */
  lesson_open: (p, f) => f.huntId === p.hunt && f.inParty !== true && (p.after ? f.read instanceof Set && f.read.has(p.after) : f.huntMs >= p.min),
  /* the hero has not hunted `hunt` nor a ground past it */
  unvisited: (p, f) => !reached(f, p.hunt),
  /* the account was never shown `card` to its end: not read, and not moved past on any hero (the shell's taught list, in `hid`). The old bar
     cards wait on it: once the Cellar's run has played, "Press a slot to change what it does" is not asked again */
  untaught: (p, f) => !(f.read instanceof Set && f.read.has(p.card)) && !(f.hid instanceof Set && f.hid.has(p.card)),
  /* hunting `hunt` for at least `min` ms of the server's hunt time (the analyzer's session clock) */
  hunt_for: (p, f) => f.huntId === p.hunt && known(f.huntMs, (ms) => ms >= p.min),
  /* THE COMPANY IN ONE PARTY (lane/first-hour-rewrite, played 2026-11-23: after the first invite the card moved on and two recruits stood in
     town): an own hero the roster shows playing, in town and outside this hero's party (`partyNames`, the server's seats), or none left */
  own_hero_out: (p, f) => known(outsideParty(f), (o) => o.length > 0),
  party_gathered: (p, f) => known(outsideParty(f), (o) => o.length === 0 && f.inParty === true),
  /* a party personal best on any ground (the server's): this hero has hunted in a party, so it knows how to make one */
  party_hunted: (p, f) => f.partied === true,
  /* THE ROADS (the `talents` section, null while the switch is off: every card on it is passed by) */
  /* a point to tell about: one left; spent: none left. A POINT THE STANDING RULE SPENT IS THE TALENT LINE'S ALONE (src/shell/talent-news.js;
     designer re-read 2026-12-11: the card and the line said the same thing), so with the rule on and none left the card is passed by */
  talents_left: (p, f) => known(f.talents, (tl) => tl.left > 0),
  talents_spent: (p, f) => known(f.talents, (tl) => tl.left === 0),
  /* THE DANGER SCALE (the `danger` section; `falls` the newest hunt's report). A ground the scale opens on is a DANGER_GROUNDS row */
  /* no `danger` section is the tier path (danger-sections.js: null, none), so a hunt with none is off the scale */
  on_scale: (p, f) => !!f.huntId && !!scaleHunt(f),
  off_scale: (p, f) => !!f.huntId && !scaleHunt(f),
  fell_back: (p, f) => known(f.falls, (n) => n > 0),
  risk_set: (p, f) => known(f.danger, (d) => !!d.risk),
  scale_ground: (p, f) => !!riskGround(f),
  /* where a hero can die (RD-Q3 a: Careful and Steady fall back first, only Bold dies): Bold in the plan or in the running hunt, or a death on record */
  can_die: (p, f) => (f.danger === undefined && f.death === undefined ? null
    : !!f.death || (!!f.danger && (f.danger.risk === 'bold' || (!!f.danger.playing && f.danger.playing.risk === 'bold')))),
  /* a press the shell recorded (Got it), or a reactive card on screen long enough to read */
  read: (p, f, c) => (f.read instanceof Set ? f.read.has(c.id) : null),
});
const PARAMS = Object.freeze({ unvisited: ['hunt'], lesson_open: ['hunt', 'min'], untaught: ['card'], card_read: ['card'], tally_counted: ['task'], tally_idle: ['task'], tally_paid_for: ['task'], in_hunt: ['hunt'], hunt_for: ['hunt', 'min'], lesson_time: ['hunt'], enter: ['hunt'], been: ['hunt'], not_elsewhere: ['hunt'], not_in: ['hunt'], unlock: ['hunt'], level_at: ['at'], hearth_cold: ['held'], party_under: ['below'], skill_xp: ['skill'], trade_xp: ['trade'],
  tally_taken: ['task'], hunt_age: ['min', 'past'], pull: ['ground', 'pocket'], eaten_at_least: ['n'], eating_fast: ['n', 'perHour'], food_low: ['min', 'n'], heroes: ['atLeast'], drink_slot: ['item'],
  carries: ['item'], stored_item: ['item'], wields: ['item'], kills: ['atLeast'], bought_drinks: ['n'] });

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
    if (['enter', 'been', 'not_elsewhere', 'unlock', 'lesson_time', 'in_hunt', 'hunt_for', 'lesson_open', 'unvisited'].includes(d.kind) && !HUNT_INDEX[d.hunt]) bad('hunt ' + d.hunt + ' is not in hunts.js');
    if (d.kind === 'hunt_age' && !HUNT_INDEX[d.past]) bad('hunt ' + d.past + ' is not in hunts.js');
    if (d.kind === 'kills' && d.atLeast !== 1) bad('kills: the server only tells the first kill (Level XP > 0), so atLeast must be 1');
    if (d.kind === 'ended' && !END_ORDER.includes(d.reason)) bad('end reason ' + d.reason + ' is not in END_ORDER');
    if (d.kind === 'skill_xp' && !SKILLS_DEF[d.skill]) bad('skill ' + d.skill + ' is not a skill');
    if (d.kind === 'trade_xp' && !Object.prototype.hasOwnProperty.call(TRADES, d.trade)) bad('trade ' + d.trade + ' is not a trade');
    if (['tally_taken', 'tally_counted', 'tally_idle', 'tally_paid_for'].includes(d.kind) && !tallyTask(d.task)) bad('task ' + d.task + ' is not one of Tamsin\'s tasks');
    if (['drink_slot', 'carries', 'wields'].includes(d.kind) && !ITEMS[d.item]) bad(d.kind + ' item ' + d.item + ' is not an item');
    if (d.kind === 'untaught' && rows === HUNT_TUTORIAL && !rows.some((x) => x.id === d.card)) bad('untaught card ' + d.card + ' is not a card');
    if (d.kind === 'card_read' && !rows.some((x) => x.id === d.card)) bad('card_read card ' + d.card + ' is not a card');
    if (d.kind === 'pull') {
      const gr = HUNT_GROUNDS[d.ground];
      if (!gr) bad('ground ' + d.ground + ' is not in hunt-grounds.js');
      else if (!(Number.isInteger(d.pocket) && gr.route.includes(d.pocket))) bad('pocket ' + d.pocket + ' is not on ' + d.ground + "'s route");
    }
  };
  const firstReactive = rows.findIndex((x) => x.reactive);
  for (const r of rows) {
    const bad = (why) => out.push(String(r && r.id) + ': ' + why);
    if (!/^[a-z0-9_]{1,40}$/.test(String(r.id)) || seen.has(r.id)) bad('id must be unique [a-z0-9_]');
    seen.add(r.id);
    if (!r.title || !r.text) bad('a card needs a title and a text');
    if (!TUTORIAL_ANCHORS[r.anchor]) bad('anchor ' + r.anchor + ' is not a tutorial anchor');
    for (const m of String(r.text).matchAll(SLOT_TOKEN)) if (!ITEMS[m[1]] && !BASIC_INDEX[m[1]]) bad('{slot:' + m[1] + '} names no item');
    const g = r.ring || {};
    if (g.item && !ITEMS[g.item]) bad('ring item ' + g.item + ' is not an item');
    if (g.crop && !CROPS[g.crop]) bad('ring crop ' + g.crop + ' is not a crop');
    if (g.skill || g.work) bad('ring skill and work are the cut bench\'s: ring a job (ring.job, a src/data/trades.js KIT_RECIPES id)');
    if (g.job && !KIT_RECIPES.some((k) => k.id === g.job)) bad('ring job ' + g.job + ' is not a kit recipe');
    if (g.task && !tallyTask(g.task)) bad('ring task ' + g.task + ' is not one of Tamsin\'s tasks');
    checkFact(bad, r.done, 'done');
    for (const w of r.when || []) checkFact(bad, w, 'when');
    if (r.when && !Array.isArray(r.when)) bad('when must be a list of facts');
    if (r.hooks && !(Array.isArray(r.hooks) && r.hooks.every((h) => typeof h === 'string' && h.length > 2))) bad('hooks must be selector strings');
    if (r.gotIt && !mentionsRead(r.done)) bad('a Got it card must finish on its read');
    if (r.party && r.done.kind !== 'enter') bad('a party card is finished by entering its party hunt');
    if (r.party && r.reactive) bad('a party card is part of the chain');
    if (AUTO_KINDS.includes(r.done.kind) && firstReactive >= 0 && rows.indexOf(r) > firstReactive) bad('a card the server finishes on its own must come before the reactive cards (the shell would replay it)');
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
/* Has another hero on this account lived through the first hour? (the roster's Levels, the shell's) */
const secondHero = (f) => (heroesOn(f) || []).some((h) => h.slot !== f.self && Number.isInteger(h.level) && h.level > KNOWN_LEVEL);
/* Is this card on this hero's way? A party card: only in a party of 2+ whose Level opens its hunt, and not while the list recommends another. A chain card: only up to
   the top of the last ground the guide enters, the Thicket (`past`, below: a hero who out-levelled it is past the first hour; "What next"
   speaks to them). A reactive card: its own facts alone. Every card: its `when`, all of it. (A card that finishes
   on a read the shell cannot record judges `done` null, which passes it by: never a wall.) */
/* only a ground FURTHER along the road passes a party's card by */
const aheadOf = (a, b) => a !== b && (!HUNT_INDEX[a] || HUNT_INDEX[a].band[0] > HUNT_INDEX[b].band[0]);
function onWay(r, f) {
  if (r.party) { if (!(f.inParty === true && f.charLevel >= HUNT_INDEX[r.done.hunt].band[0]) || (typeof f.advised === 'string' && aheadOf(f.advised, r.done.hunt))) return false; }
  if (r.knowledge && secondHero(f)) return false;
  return (r.when || []).every((w) => judge(w, f, { id: r.id }) === true);
}

/** Does the top bar show window `id` for these facts (`facts.shown`, path-sections.js pathShows)? No window, or no reader, is shown. */
export const windowShown = (facts, id) => !id || !facts || typeof facts.shown !== 'function' || facts.shown(id) === true;

/** The tutorial card this character is on, or null (finished, or out-levelled the chain's grounds). */
export function currentCard(facts, rows = HUNT_TUTORIAL) {
  const past = facts.charLevel > guideCap(rows);
  /* BACK (the shell's pin, launcher-coach.js): the lesson the player stepped back to stands while its hunt runs, read or passed by */
  /** @type {any} */
  const pinned = typeof facts.pin === 'string' ? rows.find((r) => r.id === facts.pin && !!(/** @type {any} */ (r)).lesson) : null;
  if (pinned && (pinned.when || []).some((w) => w.kind === 'lesson_open' && w.hunt === facts.huntId) && facts.inParty !== true && stated(pinned, facts)) return pinned;
  let openedIn = null;
  for (const r of rows) {
    if (r.done.kind === 'enter' && !r.party) openedIn = r.done.hunt;
    if (past && (!r.reactive || r.dayOne)) continue;
    if (facts.hid instanceof Set && facts.hid.has(r.id)) continue;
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
/** "slot 4", "slots 4 and 5", "slots 1 to 3", "slots 1, 3 and 5" for 0-based slot indices. */
export function slotWords(ix) {
  const n = ix.map((i) => i + 1);
  if (n.length === 1) return say('slot {n}', { n: n[0] });
  if (n.length > 2 && n.every((v, k) => k === 0 || v === n[k - 1] + 1)) return say('slots {from} to {to}', { from: n[0], to: n[n.length - 1] });
  return say('slots {list}', { list: listed(n.map(String)) });
}
/* A slot as the bar on screen names it: today's by its number, the new one's (?ui=iron) by its own words (src/shell/widgets/iron-coach.js). */
const spot = (f, i) => (f.grouped ? f.grouped.spot(f.slots[i]) : slotWords([i]));
const priceOf = (f, id) => { const r = Array.isArray(f.store) ? f.store.find((x) => x && x.id === id) : null; return r && Number.isInteger(r.price) ? r.price : null; };
const slotOf = (f, test) => (Array.isArray(f.slots) ? f.slots.findIndex((s) => on(s) && test(s)) : -1);
/* What a heal at `pct` wastes on a pool of `max`: the Configure action's own sum (src/shell/action-table.js wasteLine). */
export const wasteAt = (amount, pct, max) => amount - Math.round((max * (100 - pct)) / 100);
/* The armor weight that costs a role's style nothing (wornByRole: plate costs a caster and a Ranger accuracy, cloth a
   Melee): what Tamsin's card advises. */
/* The armor weight a role's first card calls right: src/data/hunt-roles.js WEIGHT_FOR_ROLE (moved there with the upgrade pick, src/core/upgrade-pick.js). */
export { WEIGHT_FOR_ROLE };
export const ROLE_WORDS = Object.freeze({ tank: 'a shield tank', melee_dps: 'a Melee hero', ranger: 'a Ranger', mage: 'a Mage', healer: 'a Healer' });
/* THE CARDS STATED FROM THE FACTS (Tyler 2026-11-16: a coach card is a short title and ONE line that names the press, tests/copy-lint.mjs coach-card).
   A builder fills its coach.js row from the facts (the slot, the item, the rune), rings what it names, and answers null when it cannot be stated truly. */
const SAY = Object.freeze({
  /* THE SECOND TRIP (back from Tamsin's pay): the invitation leads. */
  earn_the_thicket: (f) => ({ text: say(FACTS.tally_paid_for({ task: RATS.id }, f) === true ? ENDS : BROOK) }),
  /* THE COUNT IS THE SERVER'S (audit 2026-11-15 F3: "Hunt the Thicket until your 200 Gray Wolves are down" stood beside a tally reading 200/200): once her
     task's row says done, the card says what is left to do. Read from each envelope's tally, like her rats' card (tamsin_owes). */
  tamsin_pays: (f) => {
    const r = thicketRung(f);
    if (f.tally && f.tally.tasks && !f.tally.tasks[r.id]) return { text: takeWords(r), ring: { task: r.id } };
    return { text: FACTS.tally_counted({ task: r.id }, f) === true ? t(f.huntId ? 'coach.count_done' : 'coach.count_done_town', { gold: r.gold }) : wolvesWait(f, r) };
  },
  load_shot: (f) => {
    /* the bag's first stack the weapon can loose: the card names and rings it (none: the Hunts page's Ammo line says the rest) */
    const id = f.carried ? Object.keys(f.carried).find((x) => f.carried[x] > 0 && shootsItem(f.role, ITEMS[x])) : null;
    if (!id) return null;
    return { text: t('coach.load_shot', { shot: name(id) }), textIn: t('coach.load_shot_in', { shot: name(id) }), shot: id };
  },
  /* THE CELLAR'S LESSONS, each stated from the bar the server shows (a slot it struck is never named: QA pass 15) */
  cellar_hp: (f) => {
    const i = foodSlot(f);
    if (i < 0) return { text: t('coach.cellar_hp_any') };
    const s = f.slots[i];
    return { text: t('coach.cellar_hp', { slot: spot(f, i), item: name(s.id), pct: hpBelow(s) }), barSlot: i };
  },
  cellar_mana: (f) => {
    const spends = (a) => !!a && a.mana > 0 && (!f.discipline || a.disciplines.includes(f.discipline)) && underUnlock(f, a) === false;
    const k = slotOf(f, (s) => s.type === 'ability' && s.usable !== false && spends(ABILITIES[s.id]));
    const j = slotOf(f, (s) => isDrink(s) && below(s, 'self_mana_pct') !== null && s.usable !== false);
    const skill = k >= 0 ? t('coach.cellar_mana_skill', { skill: ABILITIES[f.slots[k].id].n, mana: ABILITIES[f.slots[k].id].mana }) : t('coach.cellar_mana_skills');
    if (j < 0) return { text: skill + ' ' + t('coach.cellar_mana_none'), ...(k >= 0 ? { barSlot: k } : {}) };
    const d = f.slots[j];
    return { text: skill + ' ' + t('coach.cellar_mana_drink', { slot: spot(f, j), item: name(d.id), pct: below(d, 'self_mana_pct') }), barSlot: j };
  },
  cellar_bar: (f) => (Array.isArray(f.slots) && f.slots.some(on) ? { text: t('coach.cellar_bar'), barSlot: f.slots.findIndex(on) } : null),
  cellar_rule: (f) => {
    const i = foodSlot(f);
    if (i < 0) return Array.isArray(f.slots) && f.slots.some(on) ? { text: t('coach.cellar_rule_any'), textIn: t('coach.cellar_rule_in_any'), barSlot: f.slots.findIndex(on) } : null;
    const pct = hpBelow(f.slots[i]);
    /* the new bar keeps food in Supplies, which has no such rule page: the same words inside a window too (hunting review 2026-12-23, H98) */
    return f.grouped ? { text: f.grouped.rule(pct), barSlot: i } : { text: t('coach.cellar_rule', { slot: spot(f, i), pct }), textIn: t('coach.cellar_rule_in', { pct }), barSlot: i };
  },
  cellar_waits: (f) => (Array.isArray(f.slots) && f.slots.some(on) ? { text: t('coach.cellar_waits') } : null),
  add_skill: (f) => {
    /* MEND, the one skill every weapon can cast at Level 5 with no rune: a heal already on the bar (added now, or a healer's own) finishes the card */
    const heals = (s) => on(s) && s.type === 'ability' && !!ABILITIES[s.id] && ABILITIES[s.id].lane === 'heal', m = ABILITIES.mend;
    if (!Array.isArray(f.slots) || f.slots.some(heals)) return null;
    const gap = f.slots.findIndex((x) => !x), free = gap >= 0 ? gap : f.slots.length < BAR_SLOTS ? f.slots.length : -1;
    return free < 0 ? null : { text: t('coach.add_skill', { slot: spot(f, free), skill: m.n }), textIn: t('coach.add_skill_in', { skill: m.n, pct: m.whenBelowPct }), barSlot: free };
  },
  recruit_town: (f) => (f.recruits && f.recruits.ready === true ? { text: t('coach.recruit_town', { count: f.recruits.count }), textIn: t('coach.recruit_town_in') } : null),
  cellar_end: () => (Number.isInteger(CELLAR_END) ? { text: t('coach.cellar_end', { end: CELLAR_END, ...RATS_WORDS }) } : null),
  bar_intro: (f) => (Array.isArray(f.slots) && f.slots.some(on) ? { text: t('coach.bar_intro'), barSlot: 0 } : null),
  why_it_waits: (f) => {
    const i = waitingSlot(f);
    return i < 0 ? null : { text: t('coach.why_waits', { slot: spot(f, i) }), barSlot: i };
  },
  spell_runes: (f) => {
    const i = struckSpell(f);
    const a = i >= 0 ? ABILITIES[f.slots[i].id] : null;
    const fam = a && ITEMS[a.rune] ? ITEMS[a.rune].family : null;
    const st = fam && Array.isArray(f.store) ? f.store.find((r) => r && r.partner === a.rune) : null;
    if (!fam || !RUNE_FAMILIES[fam] || !st || !name(st.id)) return null;
    return { text: t('coach.spell_runes', { slot: spot(f, i), rune: name(st.id) }), barSlot: i, store: st.id };
  },
  /* QA pass 15: "Press slot 3" while slot 3 read Out of Cooked Shrimp. A slot the SERVER struck (hr_hunt_settings_view `usable`, the bar's
     own "Out of" line) is no press: the card names one that can fire, or passes by (the hunt's low-food card and the alert say the fix). */
  food_when: (f) => {
    const i = slotOf(f, (s) => ownFood(s) && hpBelow(s) !== null && s.usable !== false);
    if (i < 0) return null;
    const s = f.slots[i], pct = hpBelow(s), heal = CONSUMABLES[s.id].amount;
    const max = Number.isFinite(f.hpMax) && f.hpMax > 0 ? f.hpMax : null;
    /* where to stop: the first step down (Configure action's 5%) that wastes nothing, but never under EAT_FLOOR_PCT (a low
       hero's few HP; the designer's 50%), where a little waste is the price of eating before a big hit */
    let to = pct;
    if (max) while (to - PCT_STEP >= EAT_FLOOR_PCT && wasteAt(heal, to, max) > 0) to -= PCT_STEP;
    /* ONE VISIT SETS BOTH (the audit's F4): lowering the own slot alone leaves the store food eating first between the two lines, and that was a
       second card and a second window ('Food Priority') made by this one's advice. */
    const j = to < pct ? slotOf(f, (x) => isFood(x) && isStore(x) && hpBelow(x) !== null && hpBelow(x) > to) : -1;
    if (f.grouped && to < pct) return { text: f.grouped.foodWhen({ item: name(s.id), other: j >= 0 ? name(f.slots[j].id) : '', pct: to }), barSlot: i, goal: to };
    if (j >= 0) return { text: t('coach.food_when_both', { slot: spot(f, i), other: spot(f, j), pct: to }), barSlot: i, goal: to };
    return to < pct ? { text: t('coach.food_when_to', { slot: spot(f, i), pct: to }), barSlot: i, goal: to }
      : { text: t('coach.food_when', { slot: spot(f, i) }), barSlot: i };
  },
  food_order: (f) => {
    const p = storeFirst(f);
    if (!p) return null;
    const S = f.slots[p.store], O = f.slots[p.own];
    if (priceOf(f, S.id) === null) return null;
    /* a later slot at a higher HP: lower it to the own slot's; an EARLIER slot: it must also move after the own slot
       (at the same HP the first slot whose conditions pass fires) */
    const higher = hpBelow(S) > hpBelow(O), first = p.store < p.own;
    const vars = { slot: spot(f, p.store), pct: hpBelow(O), own: spot(f, p.own) };
    const key = higher && first ? 'coach.food_order_both' : higher ? 'coach.food_order_lower' : 'coach.food_order_later';
    return { text: f.grouped ? f.grouped.foodOrder({ item: name(S.id), pct: hpBelow(O), own: name(O.id) }, higher, first) : t(key, vars), barSlot: p.store, goal: higher ? hpBelow(O) : null };
  },
  first_spell: (f) => {
    /* the first rune spell the worn weapon casts that THIS hero can cast now, whose family the store sells, and an empty slot to put it in.
       CAST NOW (retention dive 2026-11-20, dead moment E: every sword-and-shield hero was told to slot Frost Slam, Melee 12 and party only):
       its unlock reached on the server's skills (underUnlock, unknown = locked) and its party rule met where the hero stands (partyOnly, the
       engine's own reading). None: the card is passed by. */
    const castsNow = (x) => !underUnlock(f, x) && (!partyOnly(x, f.role) || f.inParty === true);
    const a = f.discipline ? Object.values(ABILITIES).find((x) => x.active && x.rune && x.disciplines.includes(f.discipline) && castsNow(x)) : null;
    const st = a && Array.isArray(f.store) ? f.store.find((r) => r && r.partner === a.rune) : null;
    /* the first empty slot: a gap in the bar the server shows, else the one after its last (20 slots, ACTION_SET_LIMITS) */
    const gap = Array.isArray(f.slots) ? f.slots.findIndex((x) => !x) : -1;
    const free = gap >= 0 ? gap : Array.isArray(f.slots) && f.slots.length < BAR_SLOTS ? f.slots.length : -1;
    const fam = a && ITEMS[a.rune] ? RUNE_FAMILIES[ITEMS[a.rune].family] : null;
    if (!a || !st || !name(st.id) || !fam || free < 0 || !Number.isInteger(st.price)) return null;
    /* the tab's own name (Configure action's Spells tab: a rune spell is a spell), never a tab that isn't there (designer re-read 2026-11-11) */
    return { text: t('coach.first_spell', { slot: spot(f, free), tab: f.grouped ? f.grouped.tab() : BAR_TEXT.tab_spells, spell: a.n, rune: name(st.id) }), barSlot: free, store: st.id, spell: a.id };
  },
  /* In a party a leaver takes the others home (Tyler 10-22: every ticked box, on by default): the card says so before the press (party panel 11-03). */
  leave_cellar: (f) => ({ text: f.inParty === true ? t('coach.leave_party') : t('coach.leave_cellar') }),
  styles: () => ({ text: t('coach.styles'), textIn: t('coach.styles_in') }),
  bless: (f) => {
    const b = f.blessings;
    if (!b || !Number.isInteger(b.freeUntil) || !(b.best > 0)) return null;
    /* the ONE Blessing (lane/level-costs, 2026-11-22): one press, no count to name */
    return { text: t('coach.bless') };
  },
  /* the weight that costs this hero's style nothing, named on the press (her window's line beside the picker says what each gives) */
  tamsins_task: (f) => {
    const w = WEIGHT_FOR_ROLE[f.role];
    return { text: TAMSIN_WAY, textIn: w ? t('coach.tamsins_task_in', { weight: w, label: WOLVES.label }) : t('coach.tamsins_task_in_any', { label: WOLVES.label }) };
  },
  first_eat: (f) => {
    const ate = used(f, 'food', 'own');
    const item = ate && ate.length ? ate[0].item : null;
    let i = item ? slotOf(f, (s) => s.type === 'consume' && s.id === item) : -1;
    if (i < 0 && item) i = slotOf(f, (s) => s.type === 'consume' && ownVersionOf(s.id) === item);   // a store food's slot that ate the hero's own version
    if (i < 0 || hpBelow(f.slots[i]) === null) return null;
    return { text: t('coach.first_eat', { item: name(item) }), barSlot: i };
  },
  first_drink: (f) => {
    /* the slot of the drink it drank, else the bar's first (QA pass 14: own juice stands before the store's, and a hero with none drinks the store's) */
    const d = used(f, 'drink'), had = d && d.length ? d[0].item : null;
    const mana = (s) => isDrink(s) && below(s, 'self_mana_pct') !== null;
    let i = had ? slotOf(f, (s) => mana(s) && s.id === had) : -1;
    if (i < 0 && had) i = slotOf(f, (s) => mana(s) && ownVersionOf(s.id) === had);
    if (i < 0) i = slotOf(f, mana);
    if (i < 0) return null;
    const s = f.slots[i], own = !isStore(s) ? s.id : ownVersionOf(s.id) === had ? had : null;
    if (!own && priceOf(f, s.id) === null) return null;
    return { text: own ? t('coach.first_drink_own', { item: name(own) }) : t('coach.first_drink_store'), barSlot: i };
  },
  /* unstated until the server's recruit press is ready (never a card on a guess): its count in the words */
  more_heroes: (f) => (f.recruits && f.recruits.ready === true ? { text: t('coach.more_heroes', { count: f.recruits.count }) } : null),
  /* "Depth 4 of 20", the HUD's own words for the server's step (`depth`: src/session/danger-sections.js depthOf over the `danger` section) */
  depth: (f) => {
    const d = scaleHunt(f) && f.depth && Number.isInteger(f.depth.depth) ? f.depth : null;
    return d ? { title: t('coach.depth_title', { depth: d.depth, of: d.of || DEPTHS }), text: t('coach.depth') } : null;
  },
  risk_pick: (f) => {
    const g = riskGround(f);
    return g ? { text: t('coach.risk_pick', { ground: g.name }), textIn: t('coach.risk_pick_in'), ring: { hunt: g.id } } : null;
  },
  /* BRING THEM IN ONE PRESS (02-architecture 8b.4, lane/ux-party-moment): the ground page's Bring all, on the ground the Hunts list
     advises (else the Sewer while the hero's Level is in its band), so the card, the list and the press name one ground. One hero left
     out reads its own Bring. */
  party_own: (f) => {
    const out = (outsideParty(f) || []).filter((x) => x.name);
    if (!out.length) return null;
    const lv = f.charLevel, sewer = HUNT_INDEX[SEWER];
    /* heroes just recruited, still taking their seats: the four's first ground, as go_below says a moment later */
    const g = sewer && out.length > 1 && f.visited instanceof Set && !f.visited.has(SEWER) && lv >= sewer.band[0] && lv <= sewer.band[1] ? SEWER : typeof f.advised === 'string' && Object.hasOwn(HUNT_INDEX, f.advised) ? f.advised
      : sewer && lv >= sewer.band[0] && lv <= sewer.band[1] ? SEWER : null;
    const bring = out.length > 1 ? t('hunts.party_bring_all') : t('hunts.party_bring', { name: out[0].name });
    return { text: g ? t('coach.party_own_at', { ground: HUNT_INDEX[g].name, bring }) : t('coach.party_own', { bring }), other: out[0].slot,
      ...(g ? { ring: { hunt: g } } : {}) };
  },
  /* THE FIRST SEWER HUNT (lane/teach-first-hunt): each beat names the party's own heroes from the server's seats, or is passed by */
  sewer_party: (f) => {
    const seats = sewerSeats(f);
    if (!seats.length) return null;
    const me = seats.find((s) => s.name === f.name);
    /* the viewed hero first, by its own name like the rest (copy-tonight QA #5: "(this hero)" is narration, guide §2 rule 9) */
    return { text: t('coach.sewer_party', { roles: listed([me, ...seats.filter((s) => s !== me)].filter(Boolean).map((s) => t('coach.sewer_role_' + s.role, { name: s.name }))) }) };
  },
  /* only for a hero that follows (the engine: a follower hits the monster the fight's leader is on) and only while a tank sits in the party */
  sewer_target: (f) => {
    const tank = sewerSeats(f).find((s) => s.role === 'tank' && s.name !== f.name);
    return { text: tank && f.targetMode === 'follow' && f.role !== 'tank' ? t('coach.sewer_target', { tank: tank.name }) : t('coach.sewer_target_any') };
  },
  /* another hero's tab: the healer's first (the bar that matters most to a party), else any other seat on this account's strip */
  sewer_bars: (f) => {
    const hs = heroesOn(f) || [];
    const seats = sewerSeats(f).filter((s) => s.name !== f.name).sort((a, b) => Number(b.role === 'healer') - Number(a.role === 'healer'));
    for (const s of seats) {
      const h = hs.find((x) => x.name === s.name && x.slot !== f.self);
      if (h) return { text: t('coach.sewer_bars', { name: s.name }), other: h.slot };
    }
    return null;
  },
  harvest_juice: (f) => {
    const juice = jobFor('turnip_juice');
    if (!juice) return null;
    /* Harvested, the way is the job: the ring stayed on the Farm, whose window then showed "Cook your turnips" over a field with nothing left to press (door panel 2026-11-04). */
    const ready = f.land && f.land.ready && f.land.ready.turnip > 0;
    return ready ? { text: t('coach.harvest_ready') } : { text: t('coach.harvest_cook', { recipe: juice.name }), anchor: 'crafting', ring: { job: juice.id } };
  },
  juice_slot: (f) => {
    if (!(f.carried && f.carried.turnip_juice > 0) && !(f.bank && f.bank.turnip_juice > 0)) return null;
    const st = slotOf(f, (s) => isStore(s) && BASIC_INDEX[s.id].kind === 'mana' && below(s, 'self_mana_pct') !== null);
    if (f.grouped) return { text: f.grouped.juice(name('turnip_juice')), ...(st < 0 ? {} : { barSlot: st }) };
    return st < 0 ? { text: t('coach.juice_slot', { item: name('turnip_juice') }) } : { text: t('coach.juice_slot_before', { item: name('turnip_juice'), slot: spot(f, st) }), barSlot: st };
  },
  /* the hero and the House; unstated with no offer */
  purse_goal: (f) => {
    if (!ORDINAL[(Number(f.slotsOwned) || 0) + 1] || !Number.isSafeInteger(f.slotCost) || !Number.isSafeInteger(f.gold)) return null;
    return { text: t('coach.purse_goal') };
  },
  home: (f) => {
    const deed = f.home && f.home.next;
    if (!deed || !Array.isArray(deed.items) || deed.items.some((x) => !name(x.id))) return null;
    /* the first material still short, with its count; all in the bag: the House's Buy */
    const need = deed.items.map((x) => ({ ...x, have: (f.bag && f.bag[x.id]) || 0 })).find((x) => x.have < x.qty);
    if (!need) return { text: t('coach.home_buy', { deed: deed.name }) };
    /* A MADE MATERIAL IS A JOB WITH A COUNT (plan L08; the bench cut): the card rings the job that makes it in the Work window's Jobs
       list with the count still short set on the row (windows/work.js reads ring.count), and the job ends there with the hero waiting in town. */
    const job = jobFor(need.id);
    const n = need.qty - need.have;
    if (job) return { text: t(f.endReason === 'stamina' ? 'coach.home_job' : 'coach.home_job_first', { verb: job.name.split(' ')[0], n, item: n === 1 ? name(need.id) : manyName(name(need.id), n) }), anchor: 'crafting', ring: { job: job.id, count: n } };
    return { text: t('coach.home_gather', { item: name(need.id), have: need.have, qty: need.qty }) };
  },
});

/* The first own food slot that eats on an HP rule and can fire (the kit's Cooked Shrimp on a new hero's bar), or -1. */
function foodSlot(f) { return slotOf(f, (s) => ownFood(s) && hpBelow(s) !== null && s.usable !== false && s.count !== 0); }
/** A lesson's place in its run for these facts: { n, of, prev } over the run's lessons that can be stated (1-based; `prev` the lesson Back steps to, or null). */
export function lessonPlace(card, facts) {
  if (!card || !card.lesson) return null;
  const run = HUNT_TUTORIAL.filter((r) => (/** @type {any} */ (r)).lesson === card.lesson && !!stated(r, facts || {}));
  const i = run.findIndex((r) => r.id === card.id);
  return i < 0 ? null : { n: i + 1, of: run.length, prev: i > 0 ? run[i - 1].id : null };
}
/* The card as stated from the facts ({ text, barSlot?, store?, other? }), or null when it cannot be stated truly. */
function stated(card, facts) {
  if (SAY[card.id]) return SAY[card.id](facts);
  return { text: card.text };
}

/**
 * The card as the player reads it: its words stated from the facts (SAY; else its text with each {slot:<item>} written
 * as the server's slot: "slot 4", 1-based, or "the Salted Shrimp slot" when no slot holds it), `barSlot` (the 0-based
 * bar slot its ring is on, or null), `goal` (the HP % its words ask the slot to reach, or null), `textIn` (its words inside its window) and `hooks` (the ring hooks it needs that
 * the client does not carry yet, their tokens written). `facts`: the tutorial facts. Pure; null for no card, or one
 * that cannot be stated truly.
 */
export function cardFor(card, facts) {
  if (!card) return null;
  const f = facts || {};
  const said = stated(card, f);
  if (!said) return null;
  const at = (id) => (Array.isArray(f.slots) ? f.slots.findIndex((a) => !!a && a.type === 'consume' && a.id === id) : -1);
  /* {slot:<item>} becomes the server's slot, in the card's words and its words inside the window alike */
  const slotted = (w) => w.replace(SLOT_TOKEN, (m, id) => (at(id) >= 0 ? spot(f, at(id)) : say('the {item} slot', { item: name(id) || id })));
  const text = said.text;
  const item = card.ring && card.ring.item;
  const barSlot = Number.isInteger(said.barSlot) ? said.barSlot : item && at(item) >= 0 ? at(item) : null;
  const hooks = (card.hooks || []).map((h) => h.replace('{store}', said.store || '').replace('{other}', said.other === undefined ? '' : String(said.other))
    .replace('{slot}', barSlot === null ? '' : String(barSlot)).replace('{spell}', said.spell || '').replace('{shot}', said.shot || ''));
  const textIn = said.textIn || card.inWindow || null;
  /* `said.anchor`: the words moved on to another surface (Klappa's Klub: from the bench to the bag), so the ring goes with them */
  const place = lessonPlace(card, f);
  return Object.freeze({ ...card, ...(place ? { place: Object.freeze(place) } : {}), ...(said.title ? { title: said.title } : {}), ...(said.anchor ? { anchor: said.anchor } : {}), ...(said.ring ? { ring: Object.freeze(said.ring) } : {}), text: slotted(text), barSlot, goal: Number.isFinite(said.goal) ? said.goal : null, textIn: textIn && slotted(textIn), hooks: Object.freeze(hooks) });
}

/* ── AFTER THE GUIDE: WHAT NEXT ───────────────────────────────────────────
   The fresh-hero play (designer 2026-10-22): at Level 12, 2.5 h in, the last card
   was gone and nothing on screen said what to aim at. Once currentCard is null the
   pointer shows ONE goal line, read from the same server facts plus the hero's role
   and skills: the next hunting ground by Level (a hunt-grounds.js row, so a new
   ground shows up here with no edit), the next GEAR by Level (every piece is worn by
   the hero's Level, Tyler 2026-10-24: skill-unlocks.js nextUnlock(LEVEL_REQ), only
   pieces a player can get, only the ones the role wears), and the next supply the
   weapon's skill opens (the Character window's own "Next at level" line). Display only. */

/* The skill the role's weapon trains (Tyler 2026-10-14: classless Melee / Ranged / Magic). */
export const ROLE_SKILL = Object.freeze({ tank: 'melee', melee_dps: 'melee', ranger: 'ranged', mage: 'magic', healer: 'magic' });

/**
 * Would a hero of `role` wear `id`? For the coach's NAMING only, never a gate (any hero wears any piece, Tyler
 * 2026-10-14): a weapon the role plays (hunt-roles.js: its role key, or its shield arm's: a sword is the tank's too),
 * a shield for the tank, a spellbook for its discipline's role, and armor or jewelry that costs the role's own style
 * nothing (no negative accuracy or damage field for it, src/core/member.js deriveProfile: plate costs a caster and a
 * Ranger accuracy, cloth a Melee).
 */
export function wornByRole(id, role) {
  const it = ITEMS[id];
  const skill = ROLE_SKILL[role];
  if (!it || !it.slot || !skill) return false;
  const plays = (k) => [k, SHIELD_ARM[k]].some((x) => x && (WEAPON_ROLES[x] || []).includes(role));
  if (it.slot === 'weapon') return plays(roleWeaponOf(it));
  if (isShield(it)) return role === 'tank';
  if (it.slot === 'shield' && it.discipline) return plays(roleWeaponOf({ weaponType: 'magic', discipline: it.discipline }));
  const p = deriveProfile(skill === 'melee' ? 'sword' : skill);
  return !(Number(it[p.accuracyBonusField]) < 0) && !(Number(it[p.strengthBonusField]) < 0);
}

/** Would a hero holding `worn` (an item id, or null) wield `id` as its next weapon? For the coach's NAMING only, never a gate: a weapon of
    the family in its hands (the item's weaponType: a club hears of hammers, never an Iron Sword; QA pass 16 B), anything else, or any weapon
    while the server has not said what the hero holds. */
export function wieldsLike(id, worn) {
  const it = ITEMS[id], w = worn ? ITEMS[worn] : null;
  return !it || it.slot !== 'weapon' || !w || !w.weaponType || it.weaponType === w.weaponType;
}

/* WHERE A NAMED PIECE COMES FROM (QA pass 16 B: "Klappa's Klub" named with no word of where): the open ground, lowest floor first, whose
   monsters or own rows drop it (catalogue-coherence.js reachableSources' door), or null for a piece the Shop or the kit gives. */
let DOORS = null;
function dropGroundOf(id) {
  if (!DOORS) DOORS = reachableSources();
  const m = /^drops (from|on) (\S+)$/.exec(DOORS.get(id) || '');
  if (!m) return null;
  const holds = (g) => (m[1] === 'on' ? g.id === m[2]
    : (g.pockets || []).flatMap((p) => (p.pack || []).concat(p.spawns || [], p.adds || [])).concat((HUNT_INDEX[g.hunt] || {}).spawns || []).some((s) => s.monster === m[2]));
  const hunt = groundHunts().find((h) => Object.values(OPEN_GROUNDS).some((g) => g.hunt === h && holds(g)));
  return hunt ? HUNT_INDEX[hunt].name : null;
}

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

/* WHAT TO WANT, HOURS 5 TO 20 (panel 2026-11-01: 16-22k gold and "nothing to want"; designer's ruling, PRIORITY_BOARD 2026-11-01): the purse's
   next buy on the What next line, at the server's price. Below this share of the next hero's price, it is too far off to be a goal and the house's deeds speak instead.
   A HALF (the ladder at 400,000 / 1,500,000 / 4,000,000 since Tyler 2026-11-20, one slot to start; no fifth slot since 2026-11-07): the second speaks from
   200,000 gp, the third from 750,000 gp and the fourth from 2,000,000 gp (the purse is the account's; the price is always the server's offer). */
const SAVING_FROM = 0.5;
const ORDINAL = loc(Object.freeze(['', 'first', 'second', 'third', 'fourth', 'fifth']));
const gp = (n) => n.toLocaleString(locale()) + ' gp';
/* The hero slot on offer at the server's price, with the purse beside it, or null. No offer while a slot stands empty: that hero is free (freeHeroLine). */
function heroOffer(f) {
  const purse = Number.isSafeInteger(f.gold) ? f.gold : null;
  const slot = Number.isSafeInteger(f.slotCost) && f.slotCost > 0 ? f.slotCost : null;
  const nth = ORDINAL[(Number(f.slotsOwned) || 0) + 1];
  return purse !== null && slot && nth && !emptySlot(f) ? { purse, slot, nth } : null;
}
/* A slot the player owns and has no hero in: how many heroes there are, or null (none empty, or the shell doesn't know). */
function emptySlot(f) {
  const heroes = Array.isArray(f.roster) ? f.roster.length : null;
  return heroes !== null && Number.isInteger(f.slotsOwned) && f.slotsOwned > heroes ? heroes : null;
}
/* THE RECRUITS (Tyler RD-Q6 a, 1053-recruits.sql): once the server's recruit press is ready, the rest of the company is the best thing on the
   line, doubling what the account earns for no gold. An empty slot alone says nothing: a hero is never made there by hand. */
function freeHeroLine(f) {
  const r = f.recruits;
  return r && r.ready === true && Number.isInteger(r.count) && r.count > 0 ? t('coach.goal_recruits', { count: r.count }) : null;
}
/* The house's next deed the purse covers, its materials said. Gold's first job is the next hero (lane/c-gold-matters): a deed speaks when no hero is on offer, or the hero is too far off to save for. */
function deedLine(f, offer) {
  const purse = Number.isSafeInteger(f.gold) ? f.gold : null;
  if (purse === null || (offer && purse >= offer.slot * SAVING_FROM)) return null;
  const deed = f.home && f.home.next && Array.isArray(f.home.next.items) && !f.home.next.items.some((x) => !name(x.id)) ? f.home.next : null;
  /* the first deed is the House itself (QA blind 12-11 read "Buy the House in the House") */
  return deed && purse >= deed.gold ? t(deed.name === say('House') ? 'coach.goal_house' : 'coach.goal_deed', { deed: deed.name }) : null;
}
/* THE HALL'S GOLD GOAL (newcomer audit v0.3.10, 2026-12-13: 300,000 to 700,000 gold by day two, and nothing named the House deed or the
   works): the purse's next gold goal, gated by the server's hall_works section (`works`, hall-works-sections.js hallWorksOf). While the works
   are shut, the deed they wait on when it asks gold alone (the House: 1228 opens them with it); once open, the next work at the server's quote. Only once the purse covers it; with no section, nothing. { text, look (a work is a look, its key no price: one Got It ends them all), ids } or null. */
function hallLine(f) {
  const w = f.works, purse = Number.isSafeInteger(f.gold) ? f.gold : null;
  if (!w || purse === null) return null;
  if (w.open) return w.next && Number.isSafeInteger(w.next.price) && purse >= w.next.price ? { text: t('coach.goal_work', { gold: gp(w.next.price) }), look: true, ids: ['work'] } : null;
  const deed = f.home && f.home.next;
  const line = deed && Array.isArray(deed.items) && !deed.items.length ? deedLine(f, null) : null;
  return line ? { text: line, ids: ['deed', deed.gold] } : null;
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
/* The next Level's unlocks (skill-unlocks.js nextUnlocks) as a card line says them: the first name, the rest
   counted ("Iron Sword and 3 more"). A card is one short line (Tyler 2026-11-16); the item's own page says what each is. */
function firstNamed(all) {
  const first = all[0].name, rest = all.length - 1;
  return { first, words: rest ? say('{list} and {n} more', { list: first, n: rest }) : first };
}
/* The goals a Got It never ends for good: what is wrong or waiting on this hero now (no armor, recruits, a training run). */
const OWN_GOAL = /^goal_(armour|recruits|training)/;
/**
 * WHAT NEXT IS ONE GOAL (played 2026-11-04, Level 17, about 41k: eight sentences, the Farm first, the third hero not named at all; blind 20-hour panel: "What next is a five-sentence paragraph"):
 * every goal that holds, in order of what is worth doing first, the first of them the card's words and the rest behind its More. The order: what is wrong now (no armor), a hero already paid for, a
 * hero the purse can pay, stamina the purse can buy, the next step up, a deed the purse covers, Tamsin's next hour, the Tower never climbed, then what takes waiting: the saving, a party, the gear, the ground, and last the chores: a harvest, the land, the skill, and a hall work (a look). THE DAY'S GOAL LEADS (QA pass 16 B, 12-targets 24.2: "Harvest 5 Turnip plots" led every morning of a week): a harvest is a press with nothing to decide, so it never stands over a goal that moves the account on.
 * Or null (nothing left to name). `facts`: { charLevel, role, skillLevel, defenseXp, land, inParty, gold, slotCost, slotsOwned, home, roster, visited, staminaMs, refill, tally, recruits } (recruits: the server's recruit press, { ready, count, level } or null; skillLevel: the
 * role's skill's level, or null when unknown; defenseXp: the server's Defense XP, or null when unknown; land: the account's field, { planted: plots holding a crop, ready: { crop: ready plots } },
 * or null when the server has not sent it; inParty: the hero sits in a party of 2+; roster: the account's heroes; visited: a Set of the grounds this hero has hunted; refill: the server's next
 * stamina quote; tally: { held }; training: the running training session, { skill, level, hoursToNext } from the server's
 * training section, or null; advised: the hunt the Hunts window recommends, or null; works: hall-works-sections.js hallWorksOf, or null). `read`: the account's Got It presses. Answers { id, title, text, readKey, also } (readKey: what a Got It records for the account); the id names every goal, so it changes whenever a goal comes or goes (the hunt top bar redraws on a new id, and a number
 * changing inside a goal follows in place: launcher.js sameCardWords).
 */
export function nextGoal(facts) {
  if (!facts || !Number.isInteger(facts.charLevel)) return null;
  const lines = [];
  const ids = ['goal'];
  let readKey = '';
  /* SAID ONCE (two players, 2026-12-23: "I've clicked Got It on there like 12 times per character"): a goal this account pressed Got It on (`read`, its
     key: the first two parts of its id) is left out for good, but for OWN_GOAL's, which only their own fact ends. */
  const add = (text, ...parts) => {
    const key = 'goal_' + parts.slice(0, 2).join('_');
    if (!text || (facts.read?.has(key) && !OWN_GOAL.test(key))) return;   // a line with nothing to say, or said already
    if (!lines.length) readKey = key;
    lines.push(text); ids.push(...parts);
  };
  const visited = (h) => facts.visited instanceof Set && facts.visited.has(h);
  /* A TRAINING SESSION RUNNING (the server's `training` section: its run's skill, and that skill's quote): the goal is the skill it trains,
     never the armour line (a Melee session read "Your Defense isn't training", lane/a-training-leftovers; a Defense session at the yard
     trains Defense with no armour on). Its time to the next level is the server's. */
  const train = facts.training && SKILLS_DEF[facts.training.skill] ? facts.training : null;
  if (train) {
    if (Number.isInteger(train.level) && Number.isInteger(train.hoursToNext)) {
      add(t('training.coach_next', { hours: t('training.time_hours', { count: Math.max(1, train.hoursToNext) }), skill: SKILLS_DEF[train.skill].name, level: train.level + 1 }), 'training', train.skill);
    }
  /* Defense at 0 XP means no armour worn (Tyler 2026-10-18: it trains only in armour). The fresh-hero play hit 117
     kills like that; the Shop's gloves and belts are the cheapest armour (designer 2026-10-22, the outfitter). */
  } else if (facts.defenseXp === 0) {
    add(t('coach.goal_armor'), 'armour');
  }
  add(freeHeroLine(facts), 'recruits');
  /* IDLE GOLD SPEAKS EARLY (newcomer audit v0.3.10): the hall's gold goal the purse covers stands where gold's first job always stood, after
     what is wrong and the free heroes (every hero slot is the account's from the start, so no slot is bought any more) */
  const hall = windowShown(facts, 'house') ? hallLine(facts) : null;
  if (hall && !hall.look) add(hall.text, ...hall.ids);
  const offer = heroOffer(facts);
  if (offer && offer.purse >= offer.slot) {
    add(t('coach.goal_slot', { nth: offer.nth, gold: gp(offer.slot) }), 'slot', offer.slot);
  }
  add(topUpLine(facts), 'top_up');
  /* BETTER GEAR: until this hero has been there. The page's warning and its one confirm say the rest (Tyler 2026-11-04). */
  const solo = facts.inParty !== true;
  const step = gearStep(groundHunts().map((hunt) => ({ hunt, band: HUNT_INDEX[hunt].band })), facts.charLevel, facts.advised);
  const better = step && !visited(step.hunt);
  if (better) {
    add(t('coach.goal_step_up', { ground: HUNT_INDEX[step.hunt].name, level: step.band[0] }), 'step', step.hunt);
  }
  /* The land is the ACCOUNT's (2026-12-14-shared-farm), so the line reads the field, never this hero's Farming XP
     (v0.2.35 gate: a 0-XP hero was told "nothing grows" over 5 ready turnips the others planted). Empty land asks
     for a seed (P1 2026-10-22: farming sat at zero; the kit holds 8 turnip seeds) until any hero plants; ready
     crops ask for the harvest (any hero may take it) until they are taken; a field that is only growing says nothing. */
  const land = facts.land;
  const deed = deedLine(facts, offer);
  if (deed && windowShown(facts, 'house') && !(hall && hall.text === deed)) add(deed, 'deed', facts.home.next.gold);
  /* LUCK AT 0 WITH THE FUEL IN THE BAG (playtest loop 5) */
  if (facts.hearth && facts.hearth.height === 0 && facts.hearth.held >= HEARTH_HELD && !facts.huntId && windowShown(facts, 'hearth')) {
    add(t('coach.goal_hearth'), 'hearth');
  }
  /* AN HOUR'S GOAL WITH A PRESS (played 11-04: 28 hours and no task after the wolves): nothing held, and she pays for the grounds this hero walks. */
  /* ...only in town: every Take is off mid-hunt (QA pass 11 F8). And not once today's pays are spent (playtest loop 3) */
  if (facts.tally && facts.tally.held === 0 && facts.tally.capped !== true && !facts.huntId) {
    add(t('coach.goal_tally'), 'tally');
  }
  /* THE TOWER, UNTIL ITS FIRST FLOOR (the server's best, while it offers the Tower): a party past its Level has a climb waiting every week */
  if (facts.towerBest === 0 && windowShown(facts, 'tower') && facts.charLevel >= TOWER_LEVEL) {
    add(t('coach.goal_tower'), 'tower');
  }
  if (offer && offer.purse < offer.slot && offer.purse >= offer.slot * SAVING_FROM) {
    add(t('coach.goal_saving', { nth: offer.nth, gold: gp(offer.slot) }), 'saving', offer.slot);
  }
  /* THE PARTY PITCH (designer playtest 2026-10-24): a hero with no party hears of one, for the ground the Hunts window recommends it: one ground, one name
     (never in its first Levels, before its recruits: STEP_UP.fromLevel). */
  const fits = solo && facts.charLevel >= STEP_UP.fromLevel && typeof facts.advised === 'string' && Object.hasOwn(HUNT_INDEX, facts.advised) ? facts.advised : null;
  if (fits) {
    add(t('coach.goal_party', { ground: HUNT_INDEX[fits].name }), 'party', fits);
  }
  /* THE NEXT GEAR, BY LEVEL (Tyler 2026-10-24): the lowest Level above the hero's that opens a piece a player can get
     (skill-unlocks.js: reachable only) and the role wears; with no role from the server yet, every such piece. */
  const role = ROLE_SKILL[facts.role] ? facts.role : null;
  /* A PIECE THE HERO CAN GET AND WIELD (QA pass 16 B, 12-targets 24.6: "Iron Sword" told to a club, "Klappa's Klub" with no word of where): a weapon
     of the family in the hero's hands, and the line names the ground that drops it */
  const worn = role ? (id) => wornByRole(id, role) : null;
  const keep = worn ? (id) => worn(id) && wieldsLike(id, facts.weapon) : null;
  const gear = nextUnlocks(LEVEL_REQ, facts.charLevel, keep);
  if (gear) {
    /* (gear drops: no bench makes a piece since the cut, so the line never says "made in") */
    const named = firstNamed(gear.all);
    const id = Object.keys(ITEMS).find((x) => ITEMS[x].n === named.first && ITEMS[x].reqSkill === LEVEL_REQ && (!keep || keep(x)));
    const where = id ? dropGroundOf(id) : null;
    add(where ? t('coach.goal_gear_at', { level: gear.level, gear: named.first, ground: where }) : t('coach.goal_gear', { level: gear.level, gear: named.words }), 'gear', gear.level);
  }
  /* The ground ahead, nearer than the better gear and not walked yet (QA pass 12: the list said the Glade, the coach Coppercap Warrens two floors past it). */
  const next = groundHunts().find((h) => HUNT_INDEX[h].band[0] > facts.charLevel && !visited(h) && (!better || HUNT_INDEX[h].band[0] < step.band[0]));
  if (next) {
    /* The floor is a warning, not a lock (Tyler 2026-10-18), so the line names the Level it is built for. */
    add(t('coach.goal_ground', { ground: HUNT_INDEX[next].name, level: HUNT_INDEX[next].band[0] }), next, HUNT_INDEX[next].band[0]);
  }
  if (land && land.ready && windowShown(facts, 'farm')) {
    const ready = readyWords(land.ready);
    if (ready.words.length) {
      add(t('coach.goal_harvest', { crops: listed(ready.words) }), 'harvest', ...ready.ids);
    }
  }
  if (land && land.planted === 0 && windowShown(facts, 'farm')) {
    add(t('coach.goal_plant'), 'farm');
  }
  const skill = ROLE_SKILL[facts.role];
  if (skill && Number.isInteger(facts.skillLevel)) {
    const u = nextUnlocks(skill, facts.skillLevel);
    if (u) {
      add(t('coach.goal_skill', { skill: SKILLS_DEF[skill].name, level: u.level, unlock: firstNamed(u.all).words }), skill, u.level);
    }
  }
  /* A LOOK COMES LAST (2026-12-23: "why does the game want me to spend my gold on a house cosmetic so badly?"): a hall work gives no power, so it never
     stands over a goal that moves the account on */
  if (hall && hall.look) add(hall.text, ...hall.ids);
  return lines.length ? { id: ids.join('_'), title: t('coach.what_next'), text: lines[0], readKey, also: lines.slice(1) } : null;
}
