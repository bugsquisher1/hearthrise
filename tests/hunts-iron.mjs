#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunts-iron.mjs — THE HUNTS WINDOW UNDER THE NEW INTERFACE (?ui=iron; the owner's final Hunts prototype, 2026-12-22):
// src/shell/windows/hunts-iron.js and the files it draws with, its sheet src/styles/hunts-iron.css.
//
//   node tests/hunts-iron.mjs                 every rule, the page ones in the real page on a stub server
//   node tests/hunts-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                           the window at each size, for the visual gate
//
//   HU-1  at 1366x768, 1920x1080 and 2560x1440 the list, the map and the ground stand side by side, and the Depth Limit and the hunt's own
//         press are whole in view with nothing to scroll; from 1920 up the action bar stays uncovered, and the 2560 window is the wide one
//   HU-2  the map: no two names lie over each other in any region, and a press on a name picks that ground
//   HU-14 the whole map and the whole Overview at each size (review 2026-12-23: H02, H04, H11): no scroll at Depth Limit 25, every ground's name on the paper,
//         a gap between names on one line, and the Depth Guide's leaves inside the page. Over a running fight at 1366 the guide's first page is whole
//         to the chart's last line, and a longer page ends on a whole row with an arrow that goes to the rest
//   HU-12 a warned ground says so once: its Depth bar and its press in view, and the press asks with how far under it the party stands, naming no hero again (H21; 2026-12-29: it said nothing)
//   HU-13 the plates stand in one place at Depth Limit 25 and 35; at 35 the record is still in view, the page ends on a whole row, and the arrow on the
//         Depth Limit head goes to the rest and back (H35, H54)
//   HU-16 over a fight at 1366x768: H lights the picked ground and opens no tooltip, nor does a pointer at rest where the window opens; a step of the
//         focus and of the pointer does (H74); on a ground far above the party the Depth bar and its numbers are in view with one row of the action
//         bar open, also on a screen 720 px high, and with both (H22); every ground's name is whole beside a scrollbar, and a hero's with
//         both rows open
//   HU-17 over a fight at 1366x768 in Polish and Portuguese what a death takes stands word by word apart, inside its strip, with the last plate inside the page and the
//         Depth bar and its numbers in view with one row of the action bar open and with both, the same in English at 1911x936 (2026-12-23: the words ran together and pushed half of the last plate under the frame)
//   HU-15 a press while a Depth Limit is being saved is kept (H71): the last one pressed is the one saved, then Start Hunt goes; a save refused starts nothing
//   HU-19 the answer to a Depth Limit press in a hunt lies over no plate, no press and no penalty at any size
//   HU-3  past Depth 25 what a death takes stands under its head on every tab; at Depth 25 it does not
//   HU-26 the Depth Limit's number and two presses stand on its head's line at every size, the deepest Depth held and the last death on one line over the plates past Depth 25 (in its tooltip where the window is low); its presses
//         send the number they end on once, by fives past 35 and never under 20, a Start pressed with them waits for it, and the bar ends at the limit. The ground's own danger stands under the depth bar in the place of the line of where the next hunt starts, its numbers in its tooltip (Tyler 2026-12-28, 12-29); no row at Depth 25 or where a ground has none
//   HU-4  XP and profit an hour are the player's own record or "No Record Yet", never an estimate
//   HU-5  leaving a hunt for another ground opens the comparison and sends nothing; its presses and the foot's are whole in
//         view at every size; Keep Current Hunt closes it and sends nothing
//   HU-18 a far too hard ground picked in a fight: one press in the comparison (its own, or the foot's) moves the party, a double-click on the foot
//         moves nobody, and what the comparison does not say (a friend under the ground) is asked in it, not on the foot behind it (H91)
//   HU-6  the Loot tab's chances: Depth 20 pays more a kill than Depth 1 on every ground (between them a bigger pack may pay less a kill), a Rare
//         Seal's rank odds add up to 100 percent, and a party that can use nothing of a drop has no chance at it
//   HU-7  the warning: none at or over the ground's Level, and the loss it names grows with every Level short
//   HU-9  a ground in the list, a plate and a hero's supplies each open their tooltip under the pointer; past Depth 25 it says what it gives, the engine's own
//         numbers, before what it costs (H90)
//   HU-10 the account's kills and items obtained, and the recorded supply cost, as the server says them; with no answer, no such words
//   HU-20 no food, no drink and gold under the Gold Reserve: Needs Attention says each once for the party, and Start Hunt asks first, for that hunt ends at once
//   HU-41 the list is every open ground of every region from the easiest up, none behind a press, on every tab: the recommended one marked in its place with an easier and
//         a harder ground in view beside it, one heading over the grounds above the party (a player, 2026-12-24: "keep ascending by level"; it went from Level 50 to 157)
//   HU-25 a member home while another player's heroes hunt on: the side of Depth 25 its limit is on is said with its Death Risk, and past Depth 25 the press asks once
//         before it goes, in both interfaces; with none told, no limit is said and no Death Risk said (2026-12-23)
//   HU-45 a ground that leans has the XP or the coin icon in its corner, clear of its name and its pay, its sentence the icon's name and in the tooltip with its share, and an even one has none (played with HU-41)
//   HU-40 at 1440x900 the whole map stands in its box with no ground's name cut in the list, in three languages (played through 2026-12-24); on a window
//         narrower than that, a ground picked is brought whole into view (2026-12-23: Mill Cellar and Quickthorn Maze stood half behind the frame)
//   HU-23 a loadout nobody has named is Loadout 1 in Preparation, as on the action bar and in Loadouts (H154)
//   HU-46 on a hunt with both action-bar rows open at 1920 and 2560 wide, in three languages: ten grounds or more stand whole in the list (six before,
//         Tyler 2026-12-26), no name cut, the map 600 px wide or more, and the window clear of the action bar
//   HU-26 at 1366x641 in a hunt, in Portuguese and Polish: seven items or more (8 today, 6 under a head that stays) stand in view on the Loot page once it scrolls, and nothing runs off sideways
//   HU-27 at 1366x641 in a hunt, in three languages: the map gives the page its width, and the Depth bar, Multipliers, Hunting Performance and the three plates stand
//         in view without a scroll beside the regions and the party; the Depth Guide still opens whole; at 1366x768 with both rows of the action bar open the map stands as ever
//   HU-48 on half a screen (955x936) Hunt Preparation's Gold Reserve is whole in the three languages, a six-figure amount and its gp
//   HU-51 at 1366x641 and 1280x593 in a hunt at Depth Limit 35, in three languages: what a death takes stands clear of the presses, the Multipliers stay in view, no plate's line is cut (the same audit), and the plate's tooltip keeps its values inside
//   HU-52 past Depth 25 the comparison before a switch counts Depths to the Depth Limit, as the rest of the page does (the third party audit, 2026-12-27)
//   HU-50 in a browser on a small laptop (1280x593) in Portuguese and Polish no region's tab lies on the ground's name and every tab of its page is whole (the same audit)
//   HU-49 a start refused for a full bag carries Sell Spare Gear, which opens All Heroes on its Gear tab; any other refusal has no press (both the 50-party audit, 2026-12-26)
//   HU-47 at 1366x641 in a hunt, where the map is hidden: each ground pressed after a region's tab turns the page to it, and the map is right once
//         there is room again (the 50-party audit, 2026-12-26: the page stayed on the first ground)
//   HU-55 the Burning Tower stands over the grounds, under them below its Level, with this hero's best floor and how many it has, or the Level its door asks, in three languages, and its press opens it; none
//         while the server sends no Tower; each ground says the deepest Depth reached there, alone or in a party, and one never hunted says none
//   HU-54 in town, a party with the bag and Storage nearly full: the line over Start Hunt names who, before any press and in Hunt Preparation too, whole and in view on small
//         screens in three languages, with Sell Spare Gear; a full hero reads full; with room in Storage, or in a hunt, no such line (the second party audit, 2026-12-27)
//   HU-53 no party yet, a ground picked that is neither the last hunted nor the recommended one: Bring All and Enter goes to that ground, on a computer, a small laptop and the new phone
//         look (the second party audit, 2026-12-27: it went into another)
//   HU-24 a hero whose Action Bar is all for another weapon type is in Needs Attention with Add Abilities: the press sends one bar intent and the line goes;
//         the same bar with its own weapon type worn has no such line, and today's window has the line and the press in Before you go
//   HU-21 another player's hero, whose Stamina this one is not told, has no Stamina line under the map (H130)
//   HU-23 with the world boss here and a ground weekend on: his panel leads the grounds on every tab with its presses in one row and two grounds in view, and
//         the Loot tab's Rares and Signatures stand a quarter likelier on that ground (played 2026-12-23: he was found on one tab alone, the odds any day's)
//   HU-22 a Start that puts better gear on the party's heroes first says whom and how many pieces: they come out of another hero's bag (awkward moments B5)
//   HU-11 on Preparation a hero's Food and Drink each say what one restores, on the cell and in its tooltip (owner 2026-12-22): the engine's own number for
//         the picked ground and the hero's Level, so it is the action bar's in the hunt (H149: +96 here, +74 there)
//   HU-28 the leader in training and another own hero at a job, in three languages: both reasons stand by name right over Start Hunt, whole and in view, each
//         with the press that ends it; Set as Next Hunt works meanwhile and says what has to end first, sending one plan and starting nothing; Stop Training sends one leave, Stop Job one end, and with both gone Start is on (owner 2026-12-23: "no indication
//         on the screen why i can't start the hunt?"); in today's look too
//   HU-29 the scroll bar (owner 2026-12-23: "i didnt even notice the scroll bar"): no sheet of the new look draws its own, it stands out from its slot and the page, dark
//         and paper, and is 10 px wide; at 1366x641 (a browser on a small laptop) the arrow lies on the page's cut edge
//   HU-30 two at jobs hold the party's hunt: Start Without 2 Heroes, named over it, takes those two out of the party by their own Leave (no job ended) and starts the
//         hunt for the rest, one press; whole in three languages and in today's look (four-hero review 2026-12-24: it was ten presses)
//   HU-31 the party's two lines in Completion Settings (owner 2026-12-24: one of four hunted on alone, "shouldn't there be a setting for him to leave also"): both named,
//         whole, with the server's answer, and Everyone Returns after a death or a full bag sends its one verb
//   HU-32 a line of Needs Attention with two presses or more keeps its words' width, no press over them (2026-12-24: one word a line, the presses across it)
//   HU-33 Preparation's Food, Drink and Blessing are presses: each opens where it is changed, the food on its own slot (2026-12-24: they answered no press)
//   HU-34 a hero's card under the map is a press: its own windows, and Remove from Party before a hunt, which sends that seat's one removal; an open spot opens
//         the Party window (2026-12-24: the cards answered nothing)
//   HU-35 Add to All Action Bars puts every hero's food on its own Action Bar, one bar intent a hero (2026-12-24: the same press four times)
//   HU-36 the Depth bar says the Depth the next hunt starts at and is no press: no click or key changes it, a hover still reads a Depth (Dec 23: the server's rule)
//   HU-8  the switch off: the live window, and the new stylesheet never asked for
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-71 | Hunts under the new interface - fits at three sizes, Bold's costs in view, records only, a comparison before a hunt ends
// ci-run: node tests/hunts-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunts-iron.mjs --mutate
// mutant-anchors: src/shell/windows/hunt-ready.js src/shell/windows/hunt-ready-hero.js src/shell/windows/hunt-iron-acts.js src/shell/windows/hunt-strip.js src/shell/windows/hunts-depth.js
// mutant-anchors: src/shell/windows/hunt-iron-page.js src/shell/windows/hunt-after-pane.js src/styles/iron.css src/styles/hunts-iron.css src/shell/stop-jobs.js src/shell/windows/depth-bits.js src/shell/windows/hunts.js src/shell/windows/hunt-facts.js src/shell/windows/hunts-depth.js src/shell/windows/hunt-map.js src/shell/windows/hunt-iron-prep.js src/data/shell-windows.js src/shell/loot-odds.js src/shell/ground-danger.js src/shell/go-ask.js src/shell/windows/hunt-compare.js src/session/carry-on-intents.js src/shell/party-end-lines.js src/shell/window-fit.js
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, writeFileSync, rmSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FIXTURE, wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { tradeJobsFixture } from './_client-harness.mjs';
import { inHunt } from './_social-scenes.mjs';
import { DEPTH_TEXT } from '../src/data/text/depth.js';
import { DANGER_GROUNDS, DEEP, DEPTHS } from '../src/data/danger.js';
import { HUNT_CHART, chartPinOf } from '../src/data/hunt-chart.js';
import { huntRows } from '../src/shell/hunt-list.js';
import { depthAt } from '../src/core/bands.js';
import { supplyOn } from '../src/core/hunt/amount.js';
import { CONSUMABLES } from '../src/data/consumables.js';
import { charXpForLevel } from '../src/core/xp.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const W = '[data-hs-win="hunts"] ', TABS = ['overview', 'creatures', 'loot'];
/* Hunt Preparation, a page of this window (tests/hunt-ready.mjs plays it): from the press beside the tabs, drawn once its columns are */
const R = W + '.rdy ';
const ready = async (page) => { if (!(await page.$(R + '.hp-cell'))) await page.click(W + '[data-hs-act="to-ready"]'); return wait(page, (r) => { const e = document.querySelector(r + '.hp-cell'); return !!e && e.getClientRects().length > 0; }, R, 8000); };
const SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }];
const back = async (page) => { if (await page.$(R + '.hp-cell')) await page.click(R + '[data-hs-act="ready-hunts"]'); return wait(page, (w) => { const e = document.querySelector(w + '.hw-hunts'); return !!e && e.getClientRects().length > 0; }, W, 8000); };
const stepOf = (hunt, depth) => Array.from({ length: DANGER_GROUNDS[hunt].topStep + 1 }, (_, s) => s).find((s) => depthAt(hunt, s) === depth);

/* a party of Level 28s with one ground hunted; `now`: the hunt the hero is on by itself, `risk` 'bold' a Depth Limit of 35, where heroes die,
   else 25: the server keeps the stance by the limit (3600-one-depth-rule.sql) */
const account = ({ risk = 'steady', now = null, level = 28, deep = 0, name = 'Aldric', alone = false, dry = false, events = false, busy = false, paid = null, worn = '', best = 'lime_kilns', home = null, theirs = null, after = false, falls = false, both = false, tower = null, known = [] } = {}) => (e) => {
  if (after) Object.assign(e, { hunt_after: { choice: 'job', skill: null, grace_s: 60, job: { kind: 'trade_job', id: 'shaft_b0', left: 20 }, now: null, last: null }, company: { wear_upgrades: true, keep_going: false, if_one_falls: 'all_home', heroes: 4 } });
  if (!now) for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events']) delete e[k];
  const kit = [[name, 'sword', 'damage'], ['Brannoc', 'shield', 'tank'], ['Maela', 'staff', 'healer'], ['Tamsin', 'bow', 'damage']];
  e.level = level; e.gold = 48200; e.skills.level = charXpForLevel(level);
  e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(level), gold: 48200 }, now ? {} : { active_kind: 'idle', active_id: null });
  e.stamina = { ms: 9 * 3600e3, at: e.now, max_ms: 12 * 3600e3, hunting: !!now };
  e.party = { id: '11111111-1111-4111-8111-111111111111', hunt: now, max: 4, leader_seat: 0, self_seat: 0, leader: 1, self: 1, open: true, leave_together: false, invited: [],
    members: (alone ? kit.slice(0, 1) : kit).map(([name, weapon, role], i) => ({ seat: i, unit: null, name, level, weapon, role, hunting: !!now && i === 0, away: false, hp: 200, hp_max: 220, mana: 50, mana_max: 60, stamina_ms: 9 * 3600e3 })) };
  if (falls) e.party.fall_together = false;   // a server that says the party's answer for a death or a full bag
  if (home) Object.assign(e.party, { hunt: home, hunt_risk: theirs, leader_seat: 1, members: e.party.members.map((m) => ({ ...m, hunting: m.seat > 0 })) });   // home, another player's heroes hunt on
  const at = stepOf('mosslight_glade', 14);
  e.danger = { risk, limit: risk === 'bold' ? 35 : 25, held: { mosslight_glade: at }, deepest: { mosslight_glade: stepOf('mosslight_glade', 16) }, deaths: { mosslight_glade: [stepOf('mosslight_glade', 19), Date.parse(e.now) - 3 * 3600e3] }, ...(now ? { playing: { hunt: now, from: risk, risk, limit: risk === 'bold' ? 35 : 25, start: stepOf(now, 10), step: at, cool: 0 } } : {}) };
  for (const h of known) e.danger.deepest[h] = 0;   // hunted before: its Depth Limit is the one set, never a new ground's 25
  e.hunt_bests = { min_ms: 600000, grounds: { mosslight_glade: { party: { xp_h: 71200, balance_h: 9100, supply_h: 1240, deep: stepOf('mosslight_glade', 18) } } } };
  if (both) e.hunt_bests.grounds.mosslight_glade.solo = { xp_h: 30100, balance_h: 2200, supply_h: 310, deep: stepOf('mosslight_glade', 6) };   // hunted alone too: the party's record still counts
  if (tower !== null) {   // the Burning Tower's section: this hero's best floor there, and the Level its door asks
    e.tower = { hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 1730 }, best_floor: tower, record: tower, checkpoints: [0], run: null, last: null, party: [] };
    e.entry_gates = { tower: { need: 10, level, ok: level >= 10, short: [] }, calls: {} };
  }
  if (deep) e.hunt_bests.grounds[now] = { party: { xp_h: 11556, balance_h: 3979, supply_h: 1371, deep: stepOf(now, deep) } };
  if (now) e.hunt.hunt_id = now;
  if (events) {
    const at = (h) => new Date(Date.parse(e.now) + h * 3600e3).toISOString();
    e.live_events = [{ id: 'glade_weekend', type: 'ground_finds', dial: 'findPm', pm: 1250, scope: ['mosslight_glade'], starts: at(-6), ends: at(60), live: true, lit: true }];
    e.hunt_after = { choice: 'wait', skill: null, grace_s: 60, job: null, now: null, last: null };   // his panel carries "When the hunt ends", as in the game
    if (busy) e.trade_jobs = { trades: {}, job: { id: '00000000-0000-4000-a000-0000000000b6', recipe: 'ore_b0', name: 'Mine Copper Ore', count: 5, started_at: at(-1), ends_at: at(5) } };
    e.world_boss = { hunt: 'mill_pond', min_level: 13, live: true, rehearsal: false, starts: at(-6), ends: at(60), next: at(500), pool: { size: 12000, left: 6480, fell: false }, points: 2400, due: 1, buff_until: null,
      marks: [2000, 6000, 12000].map((points, i) => ({ mark: i + 1, points, claimed: false })) };
  }
  if (paid) e.gold_estimate = { level, grounds: { [best]: { pay: 1000 } } };   // the server's pay there recommends it
  if (paid) e.hunt_bests.grounds = Object.fromEntries(Object.keys(DANGER_GROUNDS).map((h) => [h, { party: { xp_h: paid, balance_h: 9100, supply_h: 1240, deep: 0 } }]));
  if (worn) {   // a tank's bar, and the weapon type `worn` in hand
    e.equipment = Object.assign({}, e.equipment, { weapon: worn === 'ranged' ? 'practice_bow' : 'iron_sword' });
    Object.assign(e.hunt_settings, { discipline: worn, slots: ['power_strike', '', 'flame_strike'].map((id) => (id ? { action: { type: 'ability', id }, conditions: [], join: 'and', usable: true } : { empty: true })).concat(Array.from({ length: 17 }, () => ({ empty: true }))) });
  }
  if (!dry) return;   // no Stamina, food and drink bought as they are used, and gold under the Gold Reserve; the fourth hero another player's, whose Stamina this one is not told
  e.gold = e.state.gold = 3; e.hunt_settings.gold_floor = 300; e.stamina.ms = 0;
  const eats = e.hunt_settings.slots.filter((x) => x && x.action && x.action.type === 'consume');   // its bar's food and drink, bought from the store
  ['heal', 'mana'].forEach((kind, i) => { eats[i].action = { type: 'consume', id: e.hunt_settings.store.find((x) => x.kind === kind).id }; delete eats[i].count; });
  delete e.party.members[3].stamina_ms;
  e.hunt_settings.presets[0].name = 'Preset 1';   // the server's name for a loadout nobody has named (HU-23)
  e.company = { wear_upgrades: true, if_one_falls: 'all_home', heroes: 1 };   // a Start dresses the party first (HU-22)
};
/* the leader trains at the yard and Brannoc, the account's second hero, chops wood; `on` says which still stands */
const heldParty = (on) => (e, slot) => {
  Object.assign(e, { hero_slots: on.all ? [0, 1, 2] : [0, 1], account: { ...e.account, max_concurrent: 4 }, name: ['Aldric', 'Brannoc', 'Maela'][slot] || 'Hero ' + slot });
  e.party = Object.assign({}, e.party, { self_seat: slot });
  if (slot === 0 && on.train) {
    const id = '00000000-0000-4000-a000-0000000000b0', hunt = 'training_yard_melee';
    e.hunt = Object.assign(JSON.parse(JSON.stringify(FIXTURE.hunt)), { session_id: id, hunt_id: hunt, ended: false, session: { id, hunt, phase: 'hunting' } });
  }
  e.company = Object.assign({ wear_upgrades: false, if_one_falls: 'all_home', heroes: 2 }, on.plan ? { plan_hunt: on.plan } : {});
  e.trade_jobs = tradeJobsFixture(e.now);
  e.trade_jobs.job = (slot === 1 || (on.all && slot === 2)) && on.job ? { id: '33333333-3333-4333-8333-333333333333', recipe: 'chop_normal', count: 10, level: 3, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false } : null;
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const pick = async (page, hunt) => {
  await page.evaluate(([w, h]) => document.querySelector(w + '.hw-hunt[data-hunt="' + h + '"]').click(), [W, hunt]);
  return wait(page, ([w, h]) => { const li = document.querySelector(w + '.hw-hunt[data-hunt="' + h + '"]'); return !!li && li.getAttribute('aria-selected') === 'true'; }, [W, hunt], 4000);
};
const drawn = (page) => wait(page, (w) => document.querySelectorAll(w + '.hmap-pin').length > 2 && !!document.querySelector('link[href*="hunts-iron.css"]'), W, 40000);
const seen = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0), W + sel);
/* what the page asked the server to do, the reads left out */
const acts = (s, from) => s.calls.slice(from).filter((c) => !/^hr_(load|boot|account|put_client|town_here|ground_presence|chat_recent)|_(poll|view|quotes?|records?)$|^hr-accrue$/.test(c.name) || (c.body && /start|stop|leave|enter/.test(c.body.verb || ''))).map((c) => c.name + ' ' + ((c.body && c.body.verb) || ''));

const LOOK = (w) => {
  const root = document.querySelector(w + '.hw-hunts'), win = root.closest('.hs-win').getBoundingClientRect(), bar = document.querySelector('.hb-bar').getBoundingClientRect();
  const box = (s) => { const e = root.querySelector(s), b = e && e.getClientRects().length ? e.getBoundingClientRect() : null; return b && { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) }; };
  return { win: { w: Math.round(win.width), t: Math.round(win.top), b: Math.round(win.bottom), r: Math.round(win.right) }, bar: Math.round(bar.top), list: box('.hw-hunt'), map: box('.hmap-sheet'), risk: box('.hf-risks'), go: box('.hw-hunt-enter') };
};
const NAMES = (w) => {
  const names = [...document.querySelectorAll(w + '.hmap-pin')].filter((p) => p.getClientRects().length).map((p) => ({ n: p.textContent.trim(), b: p.querySelector('.hmap-name').getBoundingClientRect() })), hits = [];
  names.forEach((a, i) => names.slice(i + 1).forEach((c) => { if (Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left) > 2 && Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top) > 2) hits.push(a.n + ' / ' + c.n); }));
  return { names: names.length, hits };
};

/* what of the page a player must scroll for, and every ground's name that is off the paper */
const FITS = (w) => {
  const root = document.querySelector(w + '.hw-hunts'), sheet = root.querySelector('.hmap-sheet').getBoundingClientRect(), on = (e) => e.getClientRects().length > 0, out = [];
  const over = (s) => { const e = root.querySelector(s); if (e && on(e) && e.scrollHeight > e.clientHeight + 1) out.push(s + ' ' + e.scrollHeight + '/' + e.clientHeight); };
  over('.hw-hd-page');   // the list holds every ground, so it scrolls (HU-41)
  for (const p of root.querySelectorAll('.hmap-pin .hmap-name')) { const b = p.getBoundingClientRect(); if (on(p) && (b.left < sheet.left || b.right > sheet.right || b.top < sheet.top || b.bottom > sheet.bottom)) out.push(p.textContent.trim() + ' off the paper'); }
  return out;
};
/* where the page ends: the plates' top, the record whole in view, the row the page's foot runs through, and the arrow against what is below */
const PAGE_END = (w) => {
  const root = document.querySelector(w + '.hw-hunts'), page = root.querySelector('.hw-hd-page'), box = page.getBoundingClientRect(), up = (e) => !!e && e.getClientRects().length > 0;
  const perf = root.querySelector('.hd-perf-best'), over = page.scrollHeight > page.clientHeight + 2, pane = page.querySelector('[data-pane="' + page.getAttribute('data-tab') + '"]');
  const cut = [...pane.querySelectorAll('p, li, b, small, button, canvas')].filter(up).map((e) => [e, e.getBoundingClientRect()]).find(([, b]) => b.top < box.bottom - 3 && b.bottom > box.bottom + 3);
  return { plates: Math.round(root.querySelector('.hf-risks').getBoundingClientRect().top), perf: up(perf) && perf.getBoundingClientRect().bottom <= box.bottom + 1, over, arrow: up(root.querySelector('.hf-more')), cut: cut ? cut[0].className + ' ' + cut[0].textContent.trim().slice(0, 40) : '' };
};
/* every name on the paper, a name of the land letter by letter for it follows its river, and the pairs on one line nearer than NEAR px */
const NEAR = 8;
const LETTERS = ([w, near]) => {
  const names = [...document.querySelectorAll(w + '.hmap-pin .hmap-name')].filter((e) => e.getClientRects().length).map((e) => ({ n: e.textContent.trim(), on: [e.getBoundingClientRect()] })), out = [];
  for (const x of document.querySelectorAll(w + '.hmap-names text')) {
    if (!x.getClientRects().length) continue;
    const m = x.getScreenCTM(), on = [];
    for (let i = 0; i < x.getNumberOfChars(); i++) { const e = x.getExtentOfChar(i); if (e.width) on.push({ left: m.e + e.x * m.a, right: m.e + (e.x + e.width) * m.a, top: m.f + e.y * m.d, bottom: m.f + (e.y + e.height) * m.d }); }
    names.push({ n: x.textContent.trim(), on });
  }
  const runs = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 9 && Math.max(a.left, b.left) - Math.min(a.right, b.right) < near;
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => { if (a.on.some((p) => b.on.some((q) => runs(p, q)))) out.push(a.n + ' / ' + b.n); }));
  return { names: names.map((x) => x.n), out };
};

/* the rules no page is needed for, over the src at `base` */
async function pure(base = ROOT) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { dropScale, oddsAt, sealOf } = await imp('src/shell/loot-odds.js'), { lossPct, threatOf } = await imp('src/shell/ground-danger.js');
  const fails = [], bad = (id, what, v) => fails.push(id + ' ' + what + ' ' + JSON.stringify(v));
  const { dangerSays, dangerTip, earlyOf } = await imp('src/shell/windows/danger-words.js'), { GROUND_DANGER } = await imp('src/data/ground-danger.js');
  for (const hunt of Object.keys(DANGER_GROUNDS)) {
    const row = GROUND_DANGER[hunt], says = dangerSays(hunt), tip = dangerTip(hunt), pct = (pm) => '+' + Math.round(pm / 10) + '%';
    /* the first three grounds hit harder down to a Depth and roll no loot against it (2026-12-30): their line is danger-words.js earlyOf's */
    if ((!row && !earlyOf(hunt)) !== !says || !says !== !tip) bad('HU-26', hunt + ' and its danger', [says, tip]);
    else if (row && (/depth\.|\{|undefined|NaN/.test(says + tip) || ![...new Set(Object.values(row.hits).map(String))].every((p) => tip.includes(p.split(',').map(pct).join(' / '))))) bad('HU-26', hunt + "'s numbers", tip);
  }
  for (const hunt of Object.keys(DANGER_GROUNDS)) for (const n of [1, 4]) {
    const by = Array.from({ length: DEPTHS }, (_, i) => dropScale(hunt, i + 1, n)), seal = sealOf(hunt, n);
    if (by.some((x) => !(x > 0)) || !(by[DEPTHS - 1] > by[0])) bad('HU-6', hunt + ' for ' + n + ' does not pay more at the last Depth', by);
    if (!seal) continue;
    const odds = Array.from({ length: DEPTHS }, (_, i) => seal.chance(i + 1));
    if (!(odds[0] > 0) || !(odds[DEPTHS - 1] > odds[0])) bad('HU-6', hunt + ' for ' + n + ' finds no more Rare Seals at the last Depth', [odds[0], odds[DEPTHS - 1]]);
    for (const d of [1, 8, DEPTHS]) if (seal.ranks(d).reduce((sum, r) => sum + r.pct, 0) !== 100) bad('HU-6', hunt + ' rank odds at Depth ' + d, seal.ranks(d));
  }
  if (oddsAt(0.02, 1) !== 0.02 || oddsAt(0.02, 1.5, 0) !== 0 || oddsAt(0.9, 5) > 1) bad('HU-6', 'a chance at a Depth', [oddsAt(0.02, 1), oddsAt(0.02, 1.5, 0), oddsAt(0.9, 5)]);
  const hunt = 'muster_barrows', entry = DANGER_GROUNDS[hunt].entryLevel, weak = { gearPm: 0, skillPm: 0 }, row = { hunt, band: [entry, entry + 10] };
  const loss = [0, 5, 10, 20].map((n) => lossPct(hunt, { level: entry - n, kit: weak }));
  if (loss[0] !== 0 || loss.some((x, i) => i && x <= loss[i - 1])) bad('HU-7', 'the loss by Levels short', loss);
  if (threatOf(row, [{ name: 'a', level: entry, kit: weak }]) !== null) bad('HU-7', 'a party at the ground\'s Level is warned', entry);
  const far = threatOf(row, [{ name: 'a', level: entry, kit: weak }, { name: 'b', level: entry - 20, kit: weak }]);
  if (!far || far.gap !== 20 || far.worst !== loss[3]) bad('HU-7', 'the warning reads the lowest hero', far);
  /* H91: with the two hunts side by side, a party that is all this account's is not asked of the ground's Levels again; a bag nearly full, a friend, a seat away still are */
  const { enterAskOf } = await imp('src/shell/go-ask.js'), far4 = { r: { hunt: 'bellstone_cut', band: [24, 35], name: 'Bellstone Cut' }, level: 5, risk: 'steady', free: [], own: 4, gap: (await imp('src/shell/windows/hunt-facts.js')).gapWords, compared: true };
  const seats = [0, 1, 2, 3].map((seat) => ({ seat, name: 'H' + seat, level: 5 })), party = { id: 'p', isLeader: true, me: 0, seats };
  const asks = (o) => enterAskOf({ ...far4, party, ...o });
  if (asks({}) || !asks({ compared: false }) || !asks({ own: 3 }) || !asks({ party: { ...party, seats: seats.map((x) => (x.seat === 3 ? { ...x, away: true } : x)) } })) bad('HU-18', 'what the comparison\'s press still asks', [asks({}), asks({ compared: false }), asks({ own: 3 })]);
  /* HU-29: one bar for every window of the new look: a sheet that names its own colors or width takes the whole bar back to the browser's thin one */
  for (const f of readdirSync(join(base, 'src/styles')).filter((x) => x.endsWith('.css') && x !== 'iron.css')) {
    const own = readFileSync(join(base, 'src/styles', f), 'utf8').match(/[^\n]*data-ui="iron"[^\n]*scrollbar-(?:color|width: thin)[^\n]*/g);
    if (own) bad('HU-29', f + ' draws a scroll bar of its own', own.map((l) => l.slice(0, 80)));
  }
  const { dressedLine } = await imp('src/shell/party-end-lines.js'), four = { character: (n) => (n < 3 ? { read: (k) => (k === 'name' ? 'Hero ' + n : null) } : null) };
  const wore = [[], ['iron_sword', 'iron_helmet'], ['leather_body'], ['iron_boots']].map((w, slot) => ({ slot, wore: w })), said = [dressedLine(four, wore, true), dressedLine(four, wore.slice(0, 1), true), dressedLine(four, wore, false)];
  if (!said[0] || said[0].text !== 'Hero 1 and Hero 2: Equipped 3 pieces' || said[1] || said[2]) bad('HU-22', 'what a Start put on the party', said);
  /* one hero's piece or two are named (played 2026-12-25: "Maela: Equipped 1 piece") */
  const one = dressedLine(four, [{ slot: 1, wore: ['iron_sword'] }], true);
  if (!one || one.text !== 'Hero 1: Equipped Iron Sword') bad('HU-22', 'the one piece is not named', one);
  /* a party mate's Seal opens the report on the hero on screen; another party's switches (played 2026-12-25) */
  const { opensHere } = await imp('src/shell/alert-goes.js'), seated = (id, me) => ({ read: (k) => (k === 'party' && id ? { id, self_seat: me, leader_seat: 0, members: [{ seat: 0, name: 'A' }, { seat: 1, name: 'B' }] } : null) }), P = '00000000-0000-4000-a000-0000000000aa', Q = P.replace('aa', 'bb');
  const here = [['seal', P, P], ['party', P, P], ['seal', P, Q], ['seal', null, null], ['bag', P, P], ['farm', null, null]].map(([action, x, y]) => opensHere({ action }, seated(x, 0), seated(y, 1)));
  if (here.join() !== 'true,true,false,false,false,true') bad('HU-22', 'whose hero an alert opens on', here);
  return fails;
}

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;   // while a rule is written
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, () => pure(), async ({ fails, open, shot, runs }) => {
    const show = async (viewport, o) => {
      const at = await open({ viewport, bars: !!o.bars, touch: !!o.phone, shippedFonts: true, before: async (p) => { await iron(p); if (o.slow) await p.route(o.slow, async (r) => { await new Promise((ok) => setTimeout(ok, 1600)); await r.fallback(); }); if (o.phone) await p.addInitScript(() => localStorage.setItem('hr-phone-look', 'new')); if (o.lang) await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), o.lang); }, mutateEnv: account(o), each: o.each, residue: o.read && { coach: { read: o.read } } });
      if (o.answer) at.s.answer = Object.assign({}, at.s.answer, o.answer);
      const ok = at.up && await openWin(at.page, 'h', 'hunts') && (o.half || o.phone ? await wait(at.page, (w) => !!document.querySelector(w + '.hw-hunt') && !!document.querySelector('link[href*="hunts-iron.css"]'), W, 15000) : await drawn(at.page));
      return Object.assign(at, { ok });
    };
    const done = async (id, { ctx, errors }) => { if (errors.length) fails.push(id + ' console errors: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); };
    if (runs('HU-55')) await Promise.all([[SIZES[0], { both: true, tower: 41 }], [SIZES[1], { tower: 41 }], [SIZES[0], { tower: 41, lang: 'pl-PL' }], [SIZES[0], { tower: 41, lang: 'pt-BR' }], [SIZES[0], { tower: 0, level: 8 }], [SIZES[0], {}]].map(async ([viewport, o]) => {
      const size = ' at ' + viewport.width + ' ' + JSON.stringify(o), it = await show(viewport, o), { page } = it;
      if (!it.ok) { fails.push('HU-55 CONTROL: the window did not open' + size); await it.ctx.close(); return; }
      await pick(page, 'mosslight_glade'); await page.waitForTimeout(400);
      await shot(page, 'hunts-iron-tower-' + viewport.width + '-' + (o.lang || (o.level ? 'shut' : o.tower ? 'on' : 'none')));
      const r = await page.evaluate((w) => { const e = document.querySelector(w + '.hi-tower'), b = e.getBoundingClientRect(), list = document.querySelector(w + '.hw-hunt-list').getBoundingClientRect(), cut = [e, ...e.children].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline');
        const deep = (h) => { const d = document.querySelector(w + '.hw-hunt[data-hunt="' + h + '"] .hw-hunt-deep'); return d.getClientRects().length ? d.textContent : ''; };
        return { up: e.getClientRects().length > 0, said: Array.from(e.children).map((x) => x.textContent), cut, over: b.bottom <= list.top + 1, deep: deep('mosslight_glade'), bare: deep('bellstone_cut') }; }, W);
      if (o.tower === undefined ? r.up : !r.up || r.cut || r.over === !!o.level) fails.push('HU-55 the Tower\'s place' + size + ' ' + JSON.stringify(r));
      if (!o.lang && o.tower && r.said.join('|') !== 'The Burning Tower|Personal Best: Floor 41|1,730 Floors') fails.push('HU-55 the Tower says ' + r.said + size);
      if (o.level && r.said.join('|') !== 'The Burning Tower|Required Level|10') fails.push('HU-55 a hero under its door reads ' + r.said);
      if (!/18$/.test(r.deep) || (!o.lang && r.deep !== 'Deepest Depth 18') || r.bare) fails.push('HU-55 the deepest Depth reads "' + r.deep + '", and on a ground never hunted "' + r.bare + '"' + size);
      /* the tutorial's own ground: nothing to choose or prepare on its page, and no pay in its tooltip (played 2026-12-31) */
      if (o.level) {
        await pick(page, 'mill_cellar'); await page.waitForTimeout(400);
        await page.hover(W + '.hw-hunt[data-hunt="mill_cellar"]'); await page.waitForTimeout(700);
        const c = await page.evaluate((w) => ({ page: !!document.querySelector(w + '.hw-hunt-detail[data-tutorial]'), left: [...document.querySelectorAll(w + '.hw-hunt-detail :is(.hd-depth, .hd-perf, .hw-stance, .hw-plan-here, [data-tab="prep"])')].filter((x) => x.getClientRects().length).map((x) => x.className), tip: [...document.querySelectorAll('[role="tooltip"], .hs-tip, .ik-tip')].filter((x) => x.getClientRects().length).map((x) => x.textContent).join('|') }), W);
        if (!c.page || c.left.length || !/Tutorial/.test(c.tip) || /XP|gold|Depth/i.test(c.tip)) fails.push('HU-55 the Mill Cellar is offered like a hunt: ' + JSON.stringify(c));
      }
      if (o.both) { await page.click(W + '.hi-tower'); if (!(await wait(page, () => !!document.querySelector('[data-hs-win="tower"]') && document.querySelector('[data-hs-win="tower"]').getClientRects().length > 0, null, 6000))) fails.push('HU-55 its press opens no Tower'); }
      await done('HU-55', it);
    }));
    if (runs('HU-13')) await Promise.all(SIZES.map(async (viewport) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height, tops = [];
      for (const risk of ['steady', 'bold']) {
        const it = await show(viewport, { risk, read: ['risk_pick'] }), { page } = it;
        if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push('HU-13 CONTROL: the window did not open' + size); await it.ctx.close(); return; }
        await page.waitForTimeout(500);
        await shot(page, 'hunts-iron-' + viewport.width + '-' + risk);
        const r = await page.evaluate(PAGE_END, W);
        tops.push(r.plates);
        if (!r.perf) fails.push('HU-13 the record is out of view on ' + risk + size);
        for (const tab of TABS) {
          await page.click(W + '[data-hs-act="hd-tab"][data-tab="' + tab + '"]');
          let at = null;
          for (let i = 0; i < 12; i++) { await page.waitForTimeout(250); at = await page.evaluate(PAGE_END, W); if (!at.cut && at.over === at.arrow) break; }   // a busy runner draws the page's end later than its tab
          if (at.cut) fails.push('HU-13 ' + tab + ' ends through a row on ' + risk + size + ': ' + at.cut);
          if (at.over !== at.arrow) fails.push('HU-13 the arrow on ' + tab + ' on ' + risk + size + ' ' + JSON.stringify(at));
          if (at.over) {
            await page.click(W + '[data-hs-act="depth-more"]');
            if (!(await wait(page, (w) => document.querySelector(w + '.hw-hd-page').scrollTop > 2, W, 2500))) fails.push('HU-13 the arrow goes nowhere on ' + tab + size);
          }
        }
        await done('HU-13', it);
      }
      if (tops[0] !== tops[1]) fails.push('HU-13 the plates move when Bold is on' + size + ': ' + tops.join(' to '));
    }));
    if (runs('HU-1', 'HU-2', 'HU-3')) await Promise.all(SIZES.map(async (viewport) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height, it = await show(viewport, { risk: 'bold' }), { page } = it;
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push('HU-1 the window did not open' + size); await it.ctx.close(); return; }
      await page.waitForTimeout(600);
      const short = viewport.height < 900;   // a short screen's window stands over the action bar (iron-sizes.js), by the owner's layout
      for (const tab of TABS) {
        await page.click(W + '[data-hs-act="hd-tab"][data-tab="' + tab + '"]');
        await page.waitForTimeout(200);
        const r = await page.evaluate(LOOK, W), whole = (b) => !!b && b.t >= r.win.t && b.b <= (short ? r.win.b : Math.min(r.win.b, r.bar)) && b.r <= r.win.r;
        await shot(page, 'hunts-iron-' + viewport.width + '-' + tab);
        if (!whole(r.risk) || !whole(r.go)) fails.push('HU-1 the Hunting Risk or the hunt\'s press is not whole in view on ' + tab + size + ' ' + JSON.stringify(r));
        if (!short && r.win.b > r.bar + 1) fails.push('HU-1 the window lies over the action bar on ' + tab + size);
        if (!r.list || !r.map || !(r.list.r <= r.map.l && r.map.r <= r.risk.l)) fails.push('HU-1 the list, the map and the ground do not stand side by side' + size + ' ' + JSON.stringify(r));
        if (viewport.width === 2560 && r.win.w < 2000) fails.push('HU-1 the window is ' + r.win.w + ' px wide' + size);
        if (!(await seen(page, '.hf-pen'))) fails.push('HU-3 what a death takes is not under Bold on ' + tab + size);
      }
      /* what Depth is isn't told again to a party that hunts: the plates say where heroes can die (Tyler, 2026-12-31) */
      await page.click(W + '[data-hs-act="hd-tab"][data-tab="overview"]');   // its words are written while its page is in view
      if (!(await pick(page, 'bellstone_cut'))) fails.push('HU-3 CONTROL: a ground never hunted did not open' + size);
      await page.waitForTimeout(400);
      const told = await page.evaluate((w) => { const e = document.querySelector(w + '.hd-intro'); return e.getClientRects().length ? e.textContent : 'not in view'; }, W);
      if (told !== 'not in view') fails.push('HU-3 a ground never hunted tells a party that hunts what Depth is' + size + ': ' + told.slice(0, 120));
      const plates = await page.evaluate((w) => document.querySelector(w + '.hf-risks').textContent, W);
      if (!/No Deaths/.test(plates) || !/Death Possible/.test(plates)) fails.push('HU-3 the Depth Limit leaves out where heroes can die' + size + ': ' + plates.slice(0, 120));
      for (const { region } of HUNT_CHART) {
        await page.click(W + '.hmap-tab[data-region="' + region + '"]');
        await page.waitForTimeout(500);
        const n = await page.evaluate(NAMES, W);
        if (n.names < 2 || n.hits.length) fails.push('HU-2 the names of ' + region + size + ' ' + JSON.stringify(n));
      }
      const first = await page.evaluate((w) => { const b = document.querySelector(w + '.hmap-pin'); b.click(); return b.getAttribute('data-hunt'); }, W);
      if (!(await wait(page, ([w, h]) => { const li = document.querySelector(w + '.hw-hunt[data-hunt="' + h + '"]'); return !!li && li.getAttribute('aria-selected') === 'true'; }, [W, first], 3000))) fails.push('HU-2 a press on the map did not pick ' + first + size);
      await done('HU-1', it);
    }));
    if (runs('HU-14', 'HU-12')) await Promise.all(SIZES.map(async (viewport) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height, it = await show(viewport, {}), { page } = it;
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push('HU-14 CONTROL: the window did not open' + size); await it.ctx.close(); return; }
      await page.waitForTimeout(600);
      if (runs('HU-14')) {
        for (const hunt of ['mosslight_glade', 'bellstone_cut']) {   // one with the party's record, one with none
          await pick(page, hunt);
          await page.waitForTimeout(300);
          await shot(page, 'hunts-iron-fits-' + viewport.width + '-' + hunt);
          const cut = await page.evaluate(FITS, W);
          if (cut.length) fails.push('HU-14 ' + hunt + size + ' does not fit: ' + cut.join(', '));
        }
        for (const { region } of HUNT_CHART) {
          await page.click(W + '.hmap-tab[data-region="' + region + '"]');
          await page.waitForTimeout(500);
          const n = await page.evaluate(LETTERS, [W, NEAR]);
          if (n.out.length) fails.push('HU-14 names run together in ' + region + size + ': ' + n.out.join(', '));
          if (region === HUNT_CHART[0].region && !['The Meadowbrook', 'Copper Hill'].every((x) => n.names.some((y) => y.toLowerCase() === x.toLowerCase()))) fails.push('HU-14 the map' + size + ' left off a name of the land: ' + n.names.join(', '));
        }
        await page.click(W + '[data-hs-act="depth-guide"]');
        await wait(page, (w) => { const c = document.querySelector(w + '.dg-scene'); return !!c && c.width > 0; }, W, 4000);
        const tabs = await page.evaluate((w) => [...document.querySelectorAll(w + '.dg [role="tab"]')].map((b) => b.getAttribute('data-tab')), W);
        if (tabs.length < 3) fails.push('HU-14 CONTROL: the Depth Guide' + size + ' has ' + tabs.length + ' tabs');
        for (const tab of tabs) {
          await page.click(W + '.dg-tab[data-tab="' + tab + '"]');
          await page.waitForTimeout(250);
          const out = await page.evaluate((w) => [...document.querySelectorAll(w + '.dg-leaf')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' ' + e.scrollWidth + '/' + e.clientWidth), W);
          if (out.length) fails.push('HU-14 the Depth Guide' + size + ' is cut on ' + tab + ': ' + out.join(', '));
        }
        await page.click(W + '.dg-back');
      }
      if (runs('HU-12') && viewport.width <= 1920) {
        await page.click(W + '.hmap-tab[data-region="' + HUNT_CHART[0].region + '"]');
        await pick(page, 'coppercap_warrens');
        await page.click(W + '.hw-hunt-enter');
        await page.waitForTimeout(500);
        await shot(page, 'hunts-iron-warned-' + viewport.width);
        const r = await page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), whole = (e, p) => { if (!e || !e.getClientRects().length) return false; const a = e.getBoundingClientRect(), b = p.getBoundingClientRect(); return a.top >= b.top - 1 && a.bottom <= b.bottom + 1; };
          return { bar: whole(q('.dp-bar'), q('.hw-hd-page')), go: q('.hw-hunt-enter').textContent.trim(), said: ((m) => (m.offsetWidth > 40 ? m.textContent.trim() : 'hidden: ' + m.textContent))(q('.hw-hd-foot > .hh-intent-msg')), warned: !!q('.is-warned .hf-threat') };
        }, W);
        if (!r.warned || !r.bar || r.go !== 'Enter Anyway' || !/^Your (hero is|party is) \d+ Levels? below the recommended minimum\. Party notified\.$/.test(r.said)) fails.push('HU-12 the warned ground' + size + ' ' + JSON.stringify(r));
      }
      await done('HU-14', it);
    }));
    if (runs('HU-40')) for (const [width, lang] of [[1440, 'en'], [1440, 'pl-PL'], [1440, 'pt-BR'], [1300, 'en']]) {
      const whole = width === 1440, at0 = ' at ' + width + 'x900 in ' + lang;
      const it = await show({ width, height: 900 }, lang === 'en' ? {} : { lang }), { page } = it;
      if (!it.ok || !(await pick(page, 'coppercap_warrens'))) fails.push('HU-40 CONTROL: the window did not open');
      else {
        await page.waitForTimeout(600);
        const cut = [];
        let slid = 0, at = '';
        for (const { hunt } of await page.evaluate((w) => [...document.querySelectorAll(w + '.hmap-pin')].map((e) => ({ hunt: e.getAttribute('data-hunt'), x: e.offsetLeft })).sort((a, b) => a.x - b.x), W)) {
          const r = await page.evaluate(([w, h]) => {
            const el = document.querySelector(w + '.hmap-pin[data-hunt="' + h + '"]'), b = document.querySelector(w + '.hmap-sheet').getBoundingClientRect();
            el.click();
            return new Promise((go) => { setTimeout(() => { const on = document.querySelector(w + '.hmap-pin[data-hunt="' + h + '"]'); go({ picked: on.classList.contains('is-picked'), to: document.querySelector(w + '.hmap-chart').style.transform, out: ['.hmap-place', '.hmap-name'].filter((s) => { const e = on.querySelector(s).getBoundingClientRect(); return e.left < b.left || e.right > b.right || e.top < b.top || e.bottom > b.bottom; }) }); }, 250); });
          }, [W, hunt]);
          if (!r.picked || r.out.length) cut.push(hunt + ' ' + JSON.stringify(r));
          if (at && at !== r.to) slid++;
          at = r.to;
        }
        await shot(page, 'hunts-iron-' + width + '-picked-' + lang);
        const box = await page.$eval(W + '.hmap-sheet', (e) => e.clientWidth);
        if (whole ? slid : !slid) fails.push('HU-40 ' + (whole ? 'the map does not stand whole in its box' : 'CONTROL: the whole map fits, so no pick is brought into view') + at0 + ' (' + box + ' px)');
        const names = await page.evaluate((w) => [...document.querySelectorAll(w + '.hw-hunt-name')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), W);
        if (whole && names.length) fails.push('HU-40 the grounds\' names are cut' + at0 + ': ' + names.join(', '));
        if (cut.length) fails.push('HU-40 a picked ground is cut by the map\'s frame' + at0 + ': ' + cut.join(', '));
      }
      await done('HU-40', it);
    }
    if (runs('HU-25')) await Promise.all([[null, false], ['bold', false], ['steady', false], ['bold', true]].map(async ([theirs, old]) => {
      const o = { level: theirs ? 20 : 10, home: 'mosslight_glade', theirs }, at = 'HU-25 ' + (theirs ? 'on ' + theirs : 'untold') + (old ? ' in the old interface' : '') + ': ';
      const it = old ? await open({ viewport: SIZES[0], mutateEnv: account(o) }) : await show(SIZES[0], o), { page } = it;
      if (old) it.ok = it.up && await openWin(page, 'h', 'hunts');
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push(at + 'CONTROL: the window did not open'); await it.ctx.close(); return; }
      const read = () => page.evaluate((w) => { const up = (s) => [...document.querySelectorAll(w + s)].filter((e) => e.getClientRects().length); return { warned: up('.hf-threat').length, death: up('.hf-threat [data-k="death"]').map((e) => e.textContent), lit: up('[data-hs-act="limit"][aria-pressed="true"]').map((e) => e.dataset.to), told: up('.hw-stance-note').map((e) => e.textContent).join(), go: up('.hw-hunt-enter')[0]?.textContent.trim(), said: up('.hh-intent-msg').map((e) => e.textContent.trim()).filter(Boolean) }; }, W);
      const enters = () => it.s.calls.filter((c) => /hunt_enter/.test(c.name)).length;
      await page.waitForTimeout(500);
      await shot(page, 'hunts-iron-member-home-' + (theirs || 'untold') + (old ? '-old' : ''));
      const was = await read();
      if (was.lit.length || was.told !== (theirs ? 'Depth Limit set by party leader: ' + (theirs === 'bold' ? 'Over 25' : 'Up to 25') : 'Depth Limit set by party leader') || was.go !== 'Join' || was.said.length || (!theirs && !old && (was.warned !== 1 || was.death.length))) fails.push(at + 'the page reads ' + JSON.stringify(was));
      if (theirs) {
        await page.click(W + '.hw-hunt-enter');
        await page.waitForTimeout(400);
        const asked = await read(), sent = enters();
        if (theirs === 'bold' && (sent || asked.go.toLowerCase() !== 'enter anyway' || asked.said.join() !== 'This hunt goes past Depth 25. Heroes can die.' + (old ? ' Press again to go.' : ''))) fails.push(at + 'the first press ' + JSON.stringify([sent, asked]));
        if (theirs === 'bold') { await page.click(W + '.hw-hunt-enter'); await page.waitForTimeout(400); }
        if (enters() !== 1) fails.push(at + 'the press sent ' + enters());
      }
      await done('HU-25', it);
    }));
    if (runs('HU-14')) {
      const it = await show(SIZES[0], { now: 'mosslight_glade' }), { page } = it;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-14 CONTROL: the window did not open over a fight');
      else {
        await page.click(W + '[data-hs-act="depth-guide"]');
        await wait(page, (w) => { const c = document.querySelector(w + '.dg-scene'); return !!c && c.width > 0; }, W, 4000);
        for (const tab of ['rewards', 'moves', 'records']) {
          await page.click(W + '.dg-tab[data-tab="' + tab + '"]');
          await page.waitForTimeout(300);
          await shot(page, 'hunts-iron-guide-in-fight-' + tab);
          const leaves = await page.evaluate((w) => [...document.querySelectorAll(w + '.dg-leaf')].map((e) => {
            const b = e.getBoundingClientRect(), row = [...e.children].find((x) => { const r = x.getBoundingClientRect(); return r.top < b.bottom - 1 && r.bottom > b.bottom + 1; });
            return { over: e.scrollHeight > e.clientHeight + 2, cut: row ? row.textContent.trim().slice(0, 40) : null, arrow: !!e.nextElementSibling.getClientRects().length };
          }), W);
          if (leaves.length !== 2 || leaves.some((l) => l.cut || l.over !== l.arrow || (l.over && tab === 'rewards'))) fails.push('HU-14 the Depth Guide over a fight, ' + tab + ' ' + JSON.stringify(leaves));
          if (tab === 'moves') {
            await page.click(W + '.dg-leaf.is-more + .dg-more');
            if (!(await wait(page, (w) => !!document.querySelector(w + '.dg-leaf.is-more.is-end'), W, 2500))) fails.push('HU-14 the arrow of the Depth Guide goes nowhere');
          }
        }
        /* the browser window made larger takes a picture of another size, which comes after its page is drawn: it is painted then, not left black (review 2026-12-23) */
        await page.click(W + '.dg-tab[data-tab="rewards"]');
        const was = await page.evaluate((w) => document.querySelector(w + '.dg-scene').width, W);
        await page.setViewportSize(SIZES[1]);
        const lit = await wait(page, ([w, n]) => {
          const c = document.querySelector(w + '.dg-scene');
          if (!c || c.width === n) return false;
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let seen = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) seen++;
          return seen > d.length / 4 * 0.1;
        }, [W, was], 6000);
        await shot(page, 'hunts-iron-guide-larger');
        if (!lit) fails.push('HU-14 the Depth Guide\'s picture is black once the browser window is larger');
        /* both rows of the action bar open: the map's paper and the Depth bar stay in view (H22) */
        await page.setViewportSize(SIZES[0]);
        await page.click(W + '.dg-back');
        await page.evaluate(() => { for (const b of document.querySelectorAll('.hb-bar button')) if (['Abilities', 'Combat Rules'].includes(b.textContent.trim())) b.click(); });
        await page.waitForTimeout(700);
        await shot(page, 'hunts-iron-low');
        /* the map stands 277 px tall here; with the pictures back it is squeezed to its least, 200 */
        const low = await page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), m = q('.hmap-sheet').getBoundingClientRect(), d = q('.dp-bar').getBoundingClientRect(), p = q('.hw-hd-page').getBoundingClientRect();
          return { cap: parseFloat(q('.hw-hunts').closest('.hs-win').style.maxHeight), map: Math.round(m.height), depth: d.height > 0 && d.top >= p.top - 1 && d.bottom <= p.bottom + 1, guide: !!q('[data-hs-act="depth-guide"]').getClientRects().length };
        }, W);
        if (!(low.cap < 450)) fails.push('HU-14 CONTROL: the action bar\'s rows did not open: ' + JSON.stringify(low));
        else if (low.map < 240 || !low.depth || !low.guide) fails.push('HU-14 over a fight with both rows of the action bar open ' + JSON.stringify(low));
      }
      await done('HU-14', it);
    }
    if (runs('HU-15')) await Promise.all([true, false].map(async (saves) => {
      const it = await show(SIZES[0], { answer: { hr_hunt_depth_limit_set: (b) => {
        if (!saves) return { ok: false, error: 'rate_limited' };
        it.s.env.danger = Object.assign({}, it.s.env.danger, { limit: b.p_limit, risk: b.p_limit > 25 ? 'bold' : 'steady' });
        return { ok: true, envelope: it.s.next() };
      } } }), { page, s } = it;
      await page.route(/hr_hunt_depth_limit_set/, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.fallback(); });   // long enough for three presses on a busy machine
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push('HU-15 CONTROL: the window did not open'); await it.ctx.close(); return; }
      await page.waitForTimeout(400);
      const from = s.calls.length, went = () => s.calls.slice(from).filter((c) => c.name === 'hr_hunt_depth_limit_set' || /enter|start/.test((c.body && c.body.verb) || c.name)).map((c) => (c.name === 'hr_hunt_depth_limit_set' ? c.body.p_limit : 'start'));
      for (const sel of ['[data-to="35"]', '[data-to="50"]', '.hw-hunt-enter']) { await page.evaluate((q) => document.querySelector(q).click(), W + sel); await page.waitForTimeout(60); }
      const soon = went(), off = await page.evaluate((w) => document.querySelector(w + '.hw-hunt-enter').disabled, W);
      if (saves) for (let i = 0; i < 90 && !went().includes('start'); i++) await page.waitForTimeout(100);   // the Start goes once both saves answered, late on a busy machine
      await page.waitForTimeout(saves ? 300 : 3000);
      const all = went(), want = saves ? '50,start' : '50';
      if (soon.includes('start') || !off || [...new Set(all)].join() !== want) fails.push('HU-15 Depth 35, Depth 50 and Start Hunt pressed at once, the save ' + (saves ? 'kept' : 'refused') + ': ' + JSON.stringify([soon, off, all]));
      await it.ctx.close();
    }));
    if (runs('HU-26')) await Promise.all([...SIZES.map((v) => [v, 'en']), [SIZES[0], 'pl-PL'], [SIZES[0], 'pt-BR']].map(async ([viewport, lang]) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height + ' in ' + lang, it = await show(viewport, { risk: 'bold', lang, answer: {
        hr_hunt_depth_limit_set: (b) => { it.s.env.danger = Object.assign({}, it.s.env.danger, { limit: b.p_limit, risk: b.p_limit > 25 ? 'bold' : 'steady' }); return { ok: true, limit: b.p_limit, envelope: it.s.next() }; },
      } }), { page, s } = it;
      await page.route(/hr_hunt_depth_limit_set/, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.fallback(); });
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push('HU-26 CONTROL: the window did not open' + size); await it.ctx.close(); return; }
      await page.waitForTimeout(400);
      const read = () => page.evaluate((w) => {
        const q = (x) => document.querySelector(w + x), box = q('.hw-limit'), foot = q('.hf-risks').getBoundingClientRect(), rect = (e) => e.getBoundingClientRect(), kids = [...box.children].slice(1).filter((e) => e.getClientRects().length).map(rect), own = q('.hd-danger'),
          set = q('.hw-limit-set'), at = set.getBoundingClientRect(), head = q('.hf-risk-head .ik-sec'), more = q('.hf-more').getBoundingClientRect(), beside = more.width > 0 && more.bottom > head.getBoundingClientRect().top + 1, left = Math.max(head.getBoundingClientRect().right, beside ? more.right : 0);   // the arrow stands on its own strip over the head (2026-12-23); beside it, the limit clears it
        return { lang: document.documentElement.lang, up: box.getClientRects().length > 0, head: at.left >= left - 1 && (beside || !more.width || at.top >= more.bottom - 1) && at.right <= foot.right + 1 && at.top < head.getBoundingClientRect().bottom && at.bottom <= q('.hf-pen').getBoundingClientRect().top + 1, tip: set.title, says: box.innerText.replace(/\s+/g, ' ').trim().replace(/^− \+/, '− ' + q('.hh-step-val').value + ' +'), line: new Set(kids.map((b) => Math.round((b.top + b.bottom) / 2 / 6))).size, meet: kids.some((b, i) => i && b.left < kids[i - 1].right + 4),
          own: own.getClientRects().length ? [own.innerText.replace(/\s+/g, ' ').trim(), rect(own.lastElementChild).left > rect(own.firstElementChild).right + 4 && rect(own).height < 30, !!q('.hd-note').getClientRects().length].join('|') : '',
          out: kids.some((b) => b.right > foot.right + 1 || b.bottom > foot.top + 1), bar: Number(q('.hd-depth .dp-bar').getAttribute('aria-valuemax')),
          warn: [...document.querySelectorAll(w + '.hf-risk-go .is-warn')].map((e) => e.textContent).join(), lit: [...document.querySelectorAll(w + '.hf-risk-go[aria-pressed="true"]')].map((e) => e.dataset.to).join(), cut: [...document.querySelectorAll(w + '.hf-risk-go span')].some((e) => { const p = e.closest('.hf-risk-go').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(); return t.left < p.left || t.right > p.right || t.bottom > p.bottom; }) };
      }, W);
      await shot(page, 'hunts-iron-limit-' + viewport.width + '-' + lang);
      const a = await read();
      /* a low window leaves both records to the Depth Limit's tooltip, and the page above keeps the height */
      const low = viewport.height < 900, want = low ? /^− 35 \+$/ : /^− 35 \+ Deepest Held 16 Last Death Depth 19, 3h ago$/;
      if (a.lang !== lang || !a.up || !a.head || a.line !== (low ? 0 : 1) || a.meet || !/^.+ .*26\+\|true\|false$/.test(a.own) || (lang === 'en' && !/^Danger Focus Fire, Depth 26\+\|/.test(a.own)) || a.out || a.bar !== 35 || a.lit !== '35' || a.cut || (lang === 'en' && a.warn !== 'Death Possible,Higher Death Risk') || a.tip.split('\n').length !== 3 || (lang === 'en' && (!want.test(a.says) || !/\nDeepest Held: 16\nLast Death: Depth 19, 3h ago$/.test(a.tip)))) fails.push('HU-26 the row' + size + ' ' + JSON.stringify(a));
      if (viewport === SIZES[0] && lang === 'en') {
        await page.hover(W + '.hd-danger');
        const tip = await page.waitForFunction(() => { const e = [...document.querySelectorAll('.hw-tip-name')].find((x) => x.getClientRects().length); return e && e.parentElement.innerText.replace(/\s+/g, ' '); }, null, { timeout: 4000 }).then((h) => h.jsonValue(), () => '');
        if (!/Focus Fire .*attack the same hero\. .*Depth 35 .*\+60% Grows with every Depth\./.test(tip)) fails.push('HU-26 the Danger tooltip says ' + JSON.stringify(tip));
        await page.mouse.move(5, 5);
        const from = s.calls.length, sent = () => s.calls.slice(from).filter((c) => c.name === 'hr_hunt_depth_limit_set').map((c) => c.body.p_limit);
        await page.evaluate((w) => { for (let i = 0; i < 3; i++) document.querySelector(w + '[data-by="-1"]').click(); }, W);
        if (!(await wait(page, (w) => document.querySelector(w + '.hd-depth .dp-bar').getAttribute('aria-valuemax') === '32', W, 8000)) || sent().join() !== '32' || !/^− 32/.test((await read()).says)) fails.push('HU-26 three presses down ' + JSON.stringify([sent(), await read()]));
        const was = s.calls.length, order = () => s.calls.slice(was).filter((c) => c.name === 'hr_hunt_depth_limit_set' || /enter|start/.test((c.body && c.body.verb) || c.name)).map((c) => (c.name === 'hr_hunt_depth_limit_set' ? 'limit' : 'start'));
        await page.evaluate((w) => { document.querySelector(w + '[data-by="1"]').click(); document.querySelector(w + '.hw-hunt-enter').click(); }, W);
        for (let i = 0; i < 90 && !order().includes('start'); i++) await page.waitForTimeout(100);
        if ([...new Set(order())].join() !== 'limit,start') fails.push('HU-26 Start pressed with the Depth Limit went ' + JSON.stringify(order()));
      }
      if (viewport === SIZES[1]) {
        const max = (n) => wait(page, ([w, to]) => document.querySelector(w + '.hd-depth .dp-bar').getAttribute('aria-valuemax') === to, [W, String(n)], 8000), by = (n, times) => page.evaluate(([w, d, k]) => { for (let i = 0; i < k; i++) document.querySelector(w + '[data-by="' + d + '"]').click(); }, [W, n, times]);
        await by(1, 2);   // past 35 a press is five Depths
        if (!(await max(45)) || (await read()).lit) fails.push('HU-26 two presses up from 35 ' + JSON.stringify(await read()));
        await page.click(W + '[data-to="25"]');
        if (!(await max(25)) || (await read()).lit !== '25' || (await read()).own || (await seen(page, '.hf-pen'))) fails.push('HU-26 at Depth 25 nobody dies, and the page says else: ' + JSON.stringify(await read()));
        await by(-1, 7);   // no lower than 20
        if (!(await max(20))) fails.push('HU-26 the lowest Depth Limit ' + JSON.stringify(await read()));
        /* (past Depth 50 the bar draws the party's own stretch, not every Depth to the limit: depth-bits.js drawnTo) */
        /* the number itself is typed: Enter saves it, one past the scale is its end, and none puts the one that stands back */
        const box = W + '.hw-limit .hh-step-val', type = async (v) => { await page.click(box, { clickCount: 3 }); await page.keyboard.type(v); await page.keyboard.press('Enter'); }, value = () => page.evaluate((q) => document.querySelector(q).value, box);
        await type('180');
        if (!(await max(50)) || (await value()) !== '180' || !(await wait(page, (w) => /18\s*\/\s*180/.test(document.querySelector(w + '.hd-depth').innerText), W, 4000))) fails.push('HU-26 a Depth Limit typed ' + JSON.stringify([await value(), await read()]));
        const long = await read(), marks = await page.evaluate((w) => [...document.querySelectorAll(w + '.hd-depth .dp-ends > span')].map((e) => { const b = e.getBoundingClientRect(); return [e.textContent, b.left, b.right]; }), W);
        await shot(page, 'hunts-iron-limit-180');
        await type('900');
        if (!(await wait(page, (w) => /18\s*\/\s*500/.test(document.querySelector(w + '.hd-depth').innerText), W, 8000)) || !(await max(50)) || (await value()) !== '500') fails.push('HU-26 a Depth Limit typed past the end ' + JSON.stringify([await value(), await read()]));
        const far = await page.evaluate((w) => [...document.querySelectorAll(w + '.hd-depth .dp-ends > span')].map((e) => { const b = e.getBoundingClientRect(); return [e.textContent, b.left, b.right]; }), W);
        for (const [n, l, want] of [[180, marks, '1,20,40,50'], [500, far, '1,20,40,50']]) if (l.map((x) => x[0]).join() !== want || l.some((x, i) => i && x[1] < l[i - 1][2] + 2)) fails.push('HU-26 the numbers under a bar of ' + n + ' Depths ' + JSON.stringify(l));
        if (long.out || long.cut || (await read()).out) fails.push('HU-26 a long Depth Limit does not fit ' + JSON.stringify([long, await read()]));
        await shot(page, 'hunts-iron-limit-500');
        const kept = s.calls.length;
        await type('x');
        await page.waitForTimeout(600);
        if ((await value()) !== '500' || s.calls.slice(kept).some((c) => c.name === 'hr_hunt_depth_limit_set')) fails.push('HU-26 no number typed ' + JSON.stringify(await value()));
      }
      await done('HU-26', it);
    }));
    if (runs('HU-16')) {
      const it = await show(SIZES[0], { now: 'bellstone_cut', risk: 'bold', level: 5, deep: 12, name: 'Bartholomew Ashgrove' }), { page } = it;
      if (!it.ok) fails.push('HU-16 CONTROL: the window did not open over a fight');
      else {
        const tip = () => page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'); return e ? e.innerText.replace(/\s+/g, ' ').trim().slice(0, 60) : ''; });
        const at = () => page.evaluate((w) => { const a = document.activeElement, li = document.querySelector(w + '.hw-hunt.is-picked'); return !!li && a === li; }, W);
        await page.mouse.move(3, 300);
        if (!(await openWin(page, 'h', 'hunts'))) fails.push('HU-16 CONTROL: H did not open the window again');
        await page.waitForTimeout(600);
        const lit = await at(), self = await tip();
        if (!lit || self) fails.push('HU-16 H ' + (lit ? 'opens a tooltip by itself: ' + self : 'does not light the picked ground'));
        await page.keyboard.press('ArrowUp');
        await page.waitForTimeout(300);
        if (!(await tip())) fails.push('HU-16 CONTROL: a step of the focus opens no tooltip');
        await pick(page, 'bellstone_cut');
        const pen = await page.evaluate((w) => { const r = document.querySelector(w + '.hf-pen').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; }, W), rest = [];
        await page.mouse.move(pen.x, pen.y);
        await page.waitForTimeout(200);
        rest.push(await tip());
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        const again = await openWin(page, 'h', 'hunts');
        await page.waitForTimeout(600);
        rest.push(await tip());
        await page.mouse.move(pen.x + 3, pen.y);
        await page.waitForTimeout(200);
        rest.push(await tip());
        if (!again || !rest[0] || !rest[2]) fails.push('HU-16 CONTROL: the pointer opens no tooltip: ' + JSON.stringify([again, rest]));
        if (rest[1]) fails.push('HU-16 H opens a tooltip under a pointer at rest: ' + rest[1]);
        await page.mouse.move(3, 300);
        const depth = () => page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), d = q('.dp-bar').getBoundingClientRect(), p = q('.hw-hd-page').getBoundingClientRect();
          return { cap: parseFloat(q('.hw-hunts').closest('.hs-win').style.maxHeight), warned: !!q('.is-warned .hf-threat').getClientRects().length, costs: !!q('.hf-pen').getClientRects().length, bar: d.height > 0 && d.top >= p.top - 1 && d.bottom <= p.bottom + 1, ends: q('.dp-ends').getBoundingClientRect().bottom <= p.bottom + 1 };
        }, W);
        await page.waitForTimeout(300);
        await shot(page, 'hunts-iron-far-above-1');
        const one = await depth();
        await page.setViewportSize({ width: 1366, height: 720 });
        await page.waitForTimeout(700);
        await shot(page, 'hunts-iron-far-above-720');
        const low = await depth();
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.evaluate(() => { for (const b of document.querySelectorAll('.hi-key[data-hs-act="hi-fold"]')) b.click(); });
        await page.waitForTimeout(700);
        await shot(page, 'hunts-iron-far-above-2');
        const two = await depth(), names = await page.evaluate((w) => [...document.querySelectorAll(w + '.hi-seat-name')].filter((e) => e.scrollWidth > e.clientWidth || e.clientHeight > 40).map((e) => e.textContent), W);
        if (names.length) fails.push('HU-16 with both rows open a hero\'s name is cut or broken: ' + names.join(', '));
        if (!(two.cap < 450 && low.cap > 450 && low.cap < 530 && one.cap > 530 && [one, low, two].every((x) => x.warned && x.costs))) fails.push('HU-16 CONTROL: ' + JSON.stringify([one, low, two]));
        for (const [n, x] of [['one row', one], ['one row on a screen 720 px high', low], ['both rows', two]]) if (!x.bar || !x.ends) fails.push('HU-16 on a ground far above the party, ' + n + ' of the action bar open, the Depth bar ' + (x.bar ? 'keeps its numbers' : 'is') + ' out of view');
        /* the browser of a test draws no scrollbar (HR_SCROLLBARS=1 does): the widest one's 15 px (Safari's engine) are taken off the list */
        for (const { region } of HUNT_CHART) {
          await page.click(W + '.hmap-tab[data-region="' + region + '"]');
          await page.waitForTimeout(250);
          const cut = await page.evaluate((w) => { const l = document.querySelector(w + '.hw-hunt-list'); l.style.paddingRight = parseFloat(getComputedStyle(l).paddingRight) + Math.max(0, 15 - (l.offsetWidth - l.clientWidth)) + 'px'; const out = [...l.querySelectorAll('.hw-hunt-name')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent); l.style.paddingRight = ''; return out; }, W);
          if (cut.length) fails.push('HU-16 a name in the list is cut beside its scrollbar: ' + cut.join(', '));
        }
      }
      await done('HU-16', it);
    }
    if (runs('HU-17')) await Promise.all([['pl-PL', SIZES[0]], ['pt-BR', SIZES[0]], ['en', { width: 1911, height: 936 }]].map(async ([lang, viewport]) => {
      const it = await show(viewport, { now: 'bellstone_cut', risk: 'bold', level: 5, deep: 12, lang }), { page } = it;
      await page.waitForTimeout(500);
      const read = () => page.evaluate((w) => {
        const q = (s) => document.querySelector(w + s), box = (e) => e.getBoundingClientRect(), pen = q('.hf-pen'), page = box(q('.hw-hd-page')), bar = box(q('.dp-bar'));
        const ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, words = [...pen.querySelectorAll('span')].map(ink), edge = box(q('.hw-hunt-detail')).right + 1;
        return { lang: document.documentElement.lang, line: new Set([...pen.children].map((e) => getComputedStyle(e).textAlign)).size, cap: parseFloat(pen.closest('.hs-win').style.maxHeight), n: words.length, meet: words.some((r, i) => i && r.left < words[i - 1].right + 3), out: words.some((r) => r.right > box(pen).right + 1), bold: box(q('[data-to="50"]')).right <= edge, bar: bar.top >= page.top - 1 && box(q('.dp-ends')).bottom <= page.bottom + 1 };
      }, W);
      let tall = 0;
      for (const rows of it.ok ? ['one row', 'both rows'] : []) {
        if (rows !== 'one row') await page.evaluate(() => { for (const b of document.querySelectorAll('.hi-key[data-hs-act="hi-fold"]')) b.click(); });
        await page.waitForTimeout(700);
        await shot(page, 'hunts-iron-bold-' + lang + '-' + rows[0]);
        const a = await read();
        if (a.lang !== lang || a.n !== 4 || !(tall ? a.cap < tall - 80 : a.cap > 0)) fails.push('HU-17 CONTROL: ' + lang + ' ' + JSON.stringify(a));
        else if (a.meet || a.out || !a.bold || !a.bar || a.line !== 1) fails.push('HU-17 in ' + lang + ', ' + rows + ' of the action bar open, what a death takes does not fit: ' + JSON.stringify(a));
        tall = a.cap;
      }
      if (!it.ok) fails.push('HU-17 CONTROL: the window did not open in ' + lang);
      await done('HU-17', it);
    }));
    if (runs('HU-20', 'HU-21', 'HU-22', 'HU-23')) {
      const it = await show(SIZES[0], { dry: true }), { page, s } = it;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-20 CONTROL: the window did not open');
      else {
        const read = () => page.evaluate((w) => ({ needs: [...document.querySelectorAll(w + '.hp-need')].map((e) => e.children[0].textContent + ': ' + e.children[1].textContent), said: [...document.querySelectorAll(w + '.hh-intent-msg')].map((e) => e.textContent).join(' '),
          gives: [...document.querySelectorAll(w + '.rdy-sups > :first-child .hp-cell:is([data-k="food"], [data-k="drink"]) .hp-gives')].map((e) => e.textContent) }), R);
        const stamina = await page.evaluate((w) => [...document.querySelectorAll(w + '.hi-seat-st')].map((e) => (e.getClientRects().length ? e.lastElementChild.textContent : '-')), W);
        await ready(page);
        await page.waitForTimeout(300);
        await shot(page, 'hunts-iron-dry');
        const goes = await page.$$eval(R + '.rdy-loads > :first-child option', (l) => l.map((e) => e.textContent));
        if (goes[0] !== 'Loadout 1') fails.push('HU-23 Preparation names its loadouts ' + JSON.stringify(goes));
        const from = s.calls.length, was = await read();
        await page.click(R + '.hw-hunt-enter');
        await page.waitForTimeout(500);
        const asked = await read(), early = acts(s, from).filter((x) => /start/.test(x));
        s.answer = Object.assign({}, s.answer, { 'hr-accrue': (body) => Object.assign({ ok: true, accrued: true }, s.next(), body.verb === 'company_wear' ? { heroes: [{ slot: 0, wore: { weapon: 'iron_sword', head: 'iron_helmet' } }] } : {}) });
        await page.click(R + '.hw-hunt-enter');
        const went = await wait(page, (w) => !document.querySelector(w + '.rdy') || /party|heading|gathering/i.test([...document.querySelectorAll(w + '.hh-intent-msg')].map((e) => e.textContent).join(' ')), W, 6000);
        if (!['Food: None', 'Drink: None'].every((x) => was.needs.includes(x)) || was.needs.filter((x) => /300 gp Gold Reserve\. The hunt ends when supplies run out/.test(x)).length !== 1) fails.push('HU-20 Needs Attention reads ' + JSON.stringify(was.needs));
        if (was.gives.join() !== 'Add,Add') fails.push('HU-20 a food and a drink that ran out offer ' + JSON.stringify(was.gives));
        if (early.length || !/\S ran out of stamina\. .*300 gp Gold Reserve\. The hunt ends /.test(asked.said) || /Press again/.test(asked.said)) fails.push('HU-20 Start Hunt with no Stamina, nothing to eat and no gold ' + JSON.stringify([early, asked.said]));
        if (!went) fails.push('HU-20 the second press does not go');
        if (stamina.length !== 4 || stamina[0] === '-' || stamina[3] !== '-') fails.push('HU-21 Stamina under the map reads ' + JSON.stringify(stamina));
        for (let i = 0; i < 2; i++) await page.keyboard.press('Escape');   // a notice waits under a window as large as Hunts, and Hunt Preparation is its page
        await wait(page, () => [...document.querySelectorAll('.hw-alert')].some((e) => /Equipped/i.test(e.innerText)), null, 6000);
        await shot(page, 'hunts-iron-dressed');
        const told = await page.evaluate(() => [...document.querySelectorAll('.hw-alert')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
        if (told.filter((x) => /^\S+: Equipped Iron Sword and Iron helmet .*Open Inventory/i.test(x)).length !== 1) fails.push('HU-22 a Start that dressed the hero says ' + JSON.stringify(told));
      }
      await done('HU-20', it);
    }
    if (runs('HU-24')) await Promise.all([['ranged', null], ['shield', null], ['ranged', 'pt-BR'], ['ranged', 'pl-PL'], ['ranged', 'today']].map(async ([worn, lang]) => {
      const at = 'HU-24 ' + (lang || 'en') + ', ' + worn + ' worn: ', old = lang === 'today', row = old ? '.hw-before-line' : '.rdy .hp-need';
      const setBar = (b) => { const slots = b.p_opts.slots; it.s.env.hunt_settings.slots = Array.from({ length: 20 }, (_, i) => (slots[i] ? { usable: true, ...slots[i] } : { empty: true })); return { ok: true }; };
      const o = { worn, lang: old ? null : lang, answer: { hr_action_set_options: setBar } }, it = old ? await open({ viewport: SIZES[0], mutateEnv: account(o) }) : await show(SIZES[0], o), { page, s } = it;
      if (old) { it.ok = it.up && await openWin(page, 'h', 'hunts'); s.answer = Object.assign({}, s.answer, o.answer); }
      const picked = it.ok && await pick(page, 'bellstone_cut');
      if (!picked) { fails.push(at + 'CONTROL: the window did not open'); await it.ctx.close(); return; }
      if (!old) await ready(page);
      const stands = (n) => wait(page, ([q, k]) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length && e.querySelector('[data-hs-act="before-bar"][data-item=""]')).length === k, [W + row, n], 6000);
      if (worn === 'ranged') await stands(1); else await page.waitForTimeout(600);
      const read = () => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).map((e) => { const b = e.querySelector('[data-hs-act="before-bar"]'), r = b && b.getBoundingClientRect(), p = b && b.closest('.rdy-page, .hw-hd-page, .hs-win-body').getBoundingClientRect(); return { says: e.innerText.replace(/\s+/g, ' ').trim(), press: b ? b.innerText : '', cut: !!b && (b.scrollWidth > b.clientWidth + 1 || r.right > p.right + 1) }; }).filter((x) => /Wrong weapon|arma errado|rodzaj broni/i.test(x.says)), W + row);
      const was = await read(), want = { 'pt-BR': 'Pôr Habilidades', 'pl-PL': 'Dodaj zdolności' }[lang] || 'Add Abilities', from = s.calls.length;
      if (old) await page.evaluate((q) => { const e = document.querySelector(q); if (e) e.scrollIntoView({ block: 'center' }); }, W + row);
      await shot(page, 'hunts-iron-locked-bar-' + (lang || 'en') + '-' + worn);
      if (worn !== 'ranged') { if (was.length) fails.push(at + 'the line stands: ' + JSON.stringify(was)); await done('HU-24', it); return; }
      if (was.length !== 1 || was[0].press !== want || was[0].cut) { fails.push(at + 'the line reads ' + JSON.stringify(was)); await done('HU-24', it); return; }
      await page.click(W + row + ' [data-hs-act="before-bar"]');
      await stands(0);
      const sent = s.calls.slice(from).filter((c) => c.name === 'hr_action_set_options'), ids = s.env.hunt_settings.slots.map((x) => (x.empty ? '' : x.action.id)), left = await read();
      if (sent.length !== 1 || ids[0] !== 'power_strike' || ids[2] !== 'flame_strike' || ids[3] !== 'hunters_mark' || !ids.includes('precision_shot') || left.length) fails.push(at + 'Add Abilities ' + JSON.stringify([sent.length, ids, left]));
      await done('HU-24', it);
    }));
    if (runs('HU-28')) for (const two of [[['en', SIZES[0]], ['en', SIZES[1]]], [['pt-BR', SIZES[0]], ['pl-PL', SIZES[0]]], [['today', SIZES[0]]]]) await Promise.all(two.map(async ([lang, viewport]) => {
      const at = 'HU-28 ' + lang + ' at ' + viewport.width + ': ', old = lang === 'today', on = { train: true, job: true }, each = heldParty(on);
      const it = old ? await open({ viewport, mutateEnv: account({}), each }) : await show(viewport, { lang: lang === 'en' ? null : lang, each }), { page, s } = it;
      if (old) it.ok = it.up && await openWin(page, 'h', 'hunts');
      s.onCall = (name, body) => { if (name === 'hr_hero_plan_set') on.plan = body.p_hunt; if (name === 'hr_hunt_leave') on.train = false; if (name === 'hr_trade_job_end') on.job = false; };
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push(at + 'CONTROL: the window did not open'); await it.ctx.close(); return; }
      await wait(page, (w) => [...document.querySelectorAll(w + '.hw-enter-holds > div')].filter((e) => e.getClientRects().length).length === 2, W, 6000);
      const read = () => page.evaluate((w) => {
        const foot = document.querySelector(w + '.hw-hd-foot'), go = foot.querySelector('.hw-hunt-enter'), win = foot.closest('.hs-win').getBoundingClientRect(), g = go.getBoundingClientRect(), rows = [...foot.querySelectorAll('.hw-enter-holds > div')].filter((e) => e.getClientRects().length);
        const last = rows.length ? rows[rows.length - 1].getBoundingClientRect() : null;
        const over = (e) => { const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.top < win.top || b.bottom > win.bottom || b.right > win.right + 1 || e.scrollWidth > e.clientWidth + 1 || !(e === hit || e.contains(hit)); };
        return { off: go.disabled, gap: last && Math.round(g.top - last.bottom), beside: last && Math.round(g.left - last.right), rows: rows.map((e) => { const b = e.querySelector('button'); return { says: e.querySelector('p').innerText.trim(), press: b.hidden ? '' : b.innerText.trim(), cut: [...e.children].filter((x) => x.getClientRects().length).some(over) }; }) };
      }, W);
      const was = await read(), from = s.calls.length;
      await shot(page, 'hunts-iron-held-' + lang + '-' + viewport.width);
      if (!was.off || was.rows.length !== 2 || !was.rows[0].says.includes('Aldric') || !was.rows[1].says.includes('Brannoc') || was.rows.some((x) => !x.press || x.cut) || !(was.gap >= 0 && was.gap <= 24)) fails.push(at + 'why Start is off reads ' + JSON.stringify(was));
      else {
        const press = (act) => page.click(W + '.hw-enter-holds [data-hs-act="' + act + '"]', { timeout: 4000 }), stands = (n) => wait(page, ([w, k]) => [...document.querySelectorAll(w + '.hw-enter-holds > div')].filter((e) => e.getClientRects().length).length === k, [W, n], 8000);
        const set = W + '[data-hs-act="plan-here"]', then = { 'pt-BR': /Pare o treino e depois/, 'pl-PL': /Zatrzymaj trening, a potem/ }[lang] || /Stop the training, then start the next hunt/;
        await page.click(set, { timeout: 4000 }).catch(() => fails.push(at + 'Set as Next Hunt cannot be pressed during training'));
        const planned = await wait(page, (q) => document.querySelector(q).getAttribute('aria-pressed') === 'true', set, 8000), held = await read();
        await shot(page, 'hunts-iron-held-next-' + lang + '-' + viewport.width);
        const went = s.calls.slice(from).filter((c) => /^hr_(hero_plan_set|hunt_enter|hunt_leave|party_start)$/.test(c.name)).map((c) => c.name + ' ' + c.body.p_hunt);
        if (!planned || went.join() !== 'hr_hero_plan_set mosslight_glade' || !held.off || held.rows.length !== 2 || !then.test(held.rows[0].says) || held.rows.some((x) => x.cut)) fails.push(at + 'Set as Next Hunt during training ' + JSON.stringify([planned, went, held]));
        await press('stop-training');
        const one = await stands(1), left = await read();
        if (!one || !left.off || !left.rows[0].says.includes('Brannoc')) fails.push(at + 'after Stop Training the page reads ' + JSON.stringify(left));
        await press('stop-jobs');
        const none = await stands(0), free = await read(), sent = s.calls.slice(from).filter((c) => /^hr_(hunt_leave|trade_job_end)$/.test(c.name)).map((c) => c.name + ' ' + c.body.p_slot);
        if (!none || free.off) fails.push(at + 'with both ended Start is still off ' + JSON.stringify(free));
        if (sent.join() !== 'hr_hunt_leave 0,hr_trade_job_end 1') fails.push(at + 'the presses sent ' + JSON.stringify(sent));
      }
      await done('HU-28', it);
    }));
    if (runs('HU-30')) await Promise.all(['en', 'pt-BR', 'pl-PL', 'today', 'worker'].map(async (how) => {
      const lang = how === 'worker' ? 'en' : how, at = 'HU-30 ' + how + ': ', old = lang === 'today', viewport = SIZES[0], gone = new Set();
      const each = (e, slot) => { heldParty({ job: true, all: true })(e, slot); if (gone.has(slot)) delete e.party; else e.party.members = e.party.members.filter((m) => !gone.has(m.seat)); };
      const it = old ? await open({ viewport, mutateEnv: account({}), each }) : await show(viewport, { lang: lang === 'en' ? null : lang, each }), { page, s } = it;
      if (old) it.ok = it.up && await openWin(page, 'h', 'hunts');
      s.onCall = (name, body) => { if (name === 'hr_hunt_party_leave') gone.add(body.p_slot); };
      const go = W + '[data-hs-act="start-without"]', onScreen = () => page.evaluate(() => { const b = document.querySelector('.char-tab[aria-current="true"], .char-tab[aria-pressed="true"]'); return b ? b.dataset.slot : null; });
      /* pressed with one of the heroes at jobs on screen: it left the party, and the page turned to its empty town with nothing started (played 2026-12-29) */
      if (how === 'worker') { await page.click('.char-tab[data-slot="1"]'); for (let i = 0; i < 80 && (await onScreen()) !== '1'; i++) await page.waitForTimeout(100); await page.waitForTimeout(800); /* its screen is up: Hunts comes along open, and an H pressed before it shuts it */ it.ok = await wait(page, () => !!document.querySelector('.hs-launchers'), null, 15000) && (await onScreen()) === '1' && await openWin(page, 'h', 'hunts') && await drawn(page); }
      if (!it.ok || !(await pick(page, 'mosslight_glade')) || !(await wait(page, (q) => { const b = document.querySelector(q); return !!b && !b.hidden && !b.disabled; }, go, 8000))) { fails.push(at + 'no way to start without the heroes at jobs'); await done('HU-30', it); return; }
      const read = await page.evaluate((q) => { const b = document.querySelector(q), row = b.parentElement, win = row.closest('.hs-win').getBoundingClientRect();
        return { says: row.querySelector('p').innerText, press: b.innerText.trim(), tip: b.title, cut: [...row.children].filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.right > win.right + 1 || r.bottom > win.bottom; }).length }; }, go);
      await shot(page, 'hunts-iron-without-' + lang);
      if (!/Brannoc/.test(read.says) || !/Maela/.test(read.says) || !/2/.test(read.press) || (/^(en|today)$/.test(lang) && (read.press.toLowerCase() !== 'start without 2 heroes' || read.says !== 'Brannoc and Maela are working.')) || !read.tip || read.cut) fails.push(at + 'the way out reads ' + JSON.stringify(read));
      const from = s.calls.length;
      await page.click(go, { timeout: 4000 });
      for (let i = 0; i < 80 && !s.calls.slice(from).some((c) => c.name === 'hr_hunt_party_start'); i++) await page.waitForTimeout(100);
      const sent = s.calls.slice(from).filter((c) => /^hr_(hunt_party_leave|hunt_party_start|trade_job_end|hunt_enter|hunt_leave)$/.test(c.name)).map((c) => c.name + ' ' + c.body.p_slot + (c.body.p_hunt ? ' ' + c.body.p_hunt : ''));
      if (sent.join() !== 'hr_hunt_party_leave 1,hr_hunt_party_leave 2,hr_hunt_party_start 0 mosslight_glade') fails.push(at + 'the press sent ' + JSON.stringify(sent));
      if ((await onScreen()) !== '0') fails.push(at + 'the leader who hunts is not on screen: ' + await onScreen());
      await done('HU-30', it);
    }));
    if (runs('HU-41', 'HU-45')) await Promise.all([SIZES[0], { width: 1911, height: 936 }].map(async (viewport) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height, it = await show(viewport, { level: 38, paid: 1094203, best: 'greenfire_smelter', bars: true }), { page } = it, road = huntRows();
      const read = () => page.evaluate((w) => { const list = document.querySelector(w + '.hw-hunt-list'), rows = [...list.children], box = (e) => e.getBoundingClientRect(), room = box(list);
        const whole = (e) => box(e).top >= room.top - 1 && box(e).bottom <= room.bottom + 1, at = rows.findIndex((e) => e.classList.contains('is-picked'));
        return { order: rows.map((e) => e.dataset.hunt || e.textContent), pick: rows[at].dataset.hunt, seen: rows.filter((e) => e.dataset.hunt && whole(e)).map((e) => e.dataset.hunt), near: [rows.slice(0, at).reverse(), rows.slice(at), rows.slice(at + 1)].map((l) => l.find((e) => e.dataset.hunt)).map((e) => !!e && whole(e)), press: list.querySelectorAll('button').length,
          rec: rows.filter((e) => /^Recommended/.test((e.querySelector('.hw-hunt-tag:not([hidden])') || e.lastChild).textContent)).map((e) => e.dataset.hunt),
          over: rows.filter((e) => e.dataset.hunt).filter((li) => { const r = document.createRange(); r.selectNodeContents(li.querySelector('.hw-hunt-lv')); const a = box(r), b = box(li.querySelector('.hw-hunt-pay')); return b.width > 0 && a.right > b.left && a.bottom - 1 > b.top; }).map((e) => e.textContent) }; }, W);   // the pay may stand on a row of its own under them
      if (!it.ok) fails.push('HU-41 CONTROL: the window did not open' + size);
      else {
        await page.waitForTimeout(400);
        const want = road.flatMap((r, i) => (r.band[0] > 38 && road[i - 1].band[0] <= 38 ? ['Above Your Level', r.hunt] : [r.hunt])), open = await read();
        await shot(page, 'hunts-iron-road-' + viewport.width);
        /* opened again its lines have their last height at once: the first time they shrink as the pay comes, which can bring a neighbour in by luck */
        await openWin(page, 'h', 'hunts');
        await page.waitForTimeout(400);
        const again = await read();
        if (again.pick !== open.pick || again.near.includes(false)) fails.push('HU-41 the recommended ground is not beside an easier and a harder one as the window opens again' + size + ' ' + JSON.stringify([again.pick, again.near, again.seen]));
        await page.click(W + '.hmap-tab[data-region="morrow_hills"]');
        await page.waitForTimeout(500);
        const next = await read();
        if (open.order.join() !== want.join() || next.order.join() !== want.join() || open.press) fails.push('HU-41 the list is not every open ground in Level order' + size + ' ' + JSON.stringify([open.order, next.order, open.press]));
        /* the number under a ground's name says what it is, a million and more cut short (Tyler, 2026-12-27: "these numbers are kind of weird") */
        const pays = await page.$$eval(W + '.hw-hunt-list .hw-hunt-pay', (all) => all.filter((e) => e.getClientRects().length && e.innerText.trim()).map((e) => [e.closest('[data-hunt]').dataset.hunt, e.innerText].join(' ')));
        if (!pays.length || pays.some((p) => !/^\w+ Best XP\/h 1\.09M$/.test(p))) fails.push('HU-41 the pay under the names' + size + ' reads ' + JSON.stringify(pays));
        if (open.pick !== 'greenfire_smelter' || open.rec.join() !== 'greenfire_smelter' || open.near.includes(false)) fails.push('HU-41 the recommended ground is not marked in its place, an easier and a harder one beside it' + size + ' ' + JSON.stringify(open));
        if (next.pick !== open.pick) fails.push('HU-41 a look at another region changes the ground picked' + size + ' ' + JSON.stringify([open.pick, next.pick]));
        if (!next.seen.some((h) => chartPinOf(h).chart.region === 'morrow_hills')) fails.push('HU-41 a region\'s tab leaves its ground out of view' + size + ' ' + JSON.stringify(next));
        /* two tags at once wrap between tags, never inside one (played 2026-12-25: "Recommended Not Yet / Hunted"): the line is held a little narrower than both, as a longer language's tags would make it */
        const broken = await page.evaluate((w) => { const tag = document.querySelector(w + '.hw-hunt.is-picked .hw-hunt-tag'), was = [...tag.children].map((e) => e.textContent), off = tag.hidden;
          tag.hidden = false;   // the ground picked by now may carry no tag
          ['Recommended', 'Not Yet Hunted'].forEach((s, i) => { tag.children[i].textContent = s; });
          tag.style.width = Math.floor([...tag.children].reduce((n, e) => n + e.getBoundingClientRect().width, 0) - 10) + 'px';
          const end = tag.getBoundingClientRect().right, bad = [...tag.children].filter((e) => e.offsetHeight > 24 || e.getClientRects().length > 1 || e.getBoundingClientRect().right > end + 1).map((e) => e.textContent);   // past the edge too (the audit's 1366x641, 2026-12-26)
          tag.style.width = ''; tag.hidden = off; was.forEach((s, i) => { tag.children[i].textContent = s; }); return bad; }, W);
        if (broken.length) fails.push('HU-41 a tag breaks across two lines' + size + ' ' + broken);
        if (open.over.length) fails.push('HU-41 a ground\'s Levels lie over its pay' + size + ' ' + JSON.stringify(open.over));
        /* what a ground pays more of, off the row the engine pays by (src/data/ground-rates.js xpPm), with its share in the tooltip */
        const leans = await page.evaluate((w) => [...document.querySelectorAll(w + '.hw-hunt-list .hw-hunt[data-hunt]')].map((li) => { const e = li.querySelector('.hw-hunt-pays'), rects = ['.hw-hunt-name', '.hw-hunt-pay'].flatMap((q) => { const n = document.createRange(); n.selectNodeContents(li.querySelector(q)); return [...n.getClientRects()]; });
          const a = e && e.getBoundingClientRect(), b = li.getBoundingClientRect(); return [li.dataset.hunt, e ? e.dataset.pays : '', e ? e.getAttribute('aria-label') : '', !!e && (a.width !== 24 || a.right > b.right || a.top < b.top || rects.some((r) => r.right > a.left && r.bottom > a.top && r.top + 4 < a.bottom))]; }), W);
        const SAYS = { xp: 'This ground is great for XP. Expect less profit.', gold: 'This ground is great for gold. Expect less XP.', '': '' };
        const badLean = leans.filter(([hunt, pays, says, over]) => { const pm = hunt === 'mill_cellar' ? 1000 : (DANGER_GROUNDS[hunt] || {}).xpPm ?? 1000; /* the Mill Cellar is the tutorial's: one hunt, never picked for what it pays, so it wears no icon (Tyler, 2026-12-25) */ return over || pays !== (pm > 1000 ? 'xp' : pm < 1000 ? 'gold' : '') || says !== SAYS[pays]; });
        if (badLean.length || !['xp', 'gold', ''].every((k) => leans.some((x) => x[1] === k))) fails.push('HU-45 a ground\'s icon' + size + ' ' + JSON.stringify(badLean.length ? badLean : leans));
        const line = page.locator(W + '.hw-hunt[data-hunt="greenfire_smelter"]');
        await page.waitForTimeout(900);   // the tab brought another region's ground into view, and holds it there for a second (hunt-fold.js SETTLES)
        await line.scrollIntoViewIfNeeded();
        const mark = await line.locator('.hw-hunt-pays').boundingBox();
        await page.mouse.move(mark.x + 4, mark.y + 4); await page.mouse.move(mark.x + 10, mark.y + 10); await page.waitForTimeout(200);
        const card = await page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
        await shot(page, 'hunts-iron-pays-' + viewport.width);
        if (!card.includes(SAYS.xp + ' +15% Level XP, −15% Gold') || !/Recommended ?(Past Hunts|Estimated Rewards)/.test(card)) fails.push('HU-45 the icon\'s tooltip reads' + size + ' ' + JSON.stringify(card));
      }
      await done('HU-41', it);
    }));
    if (runs('HU-3', 'HU-4', 'HU-9', 'HU-11')) {
      const it = await show(SIZES[0], {}), { page } = it, perf = async () => page.evaluate((w) => { const e = document.querySelector(w + '.hd-perf'); return e.innerText.replace(/\s+/g, ' '); }, W);
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) fails.push('HU-4 CONTROL: the window did not open');
      else {
        await page.waitForTimeout(400);
        if (await seen(page, '.hf-pen')) fails.push('HU-3 Steady shows what a death takes');
        const own = await perf(), tip = async (sel) => {
          await page.hover(W + sel);
          await page.waitForTimeout(150);
          return page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'); return e ? e.innerText.trim() : ''; });
        };
        if (runs('HU-9')) {
          const tips = [await tip('.hw-hunt[data-hunt="bellstone_cut"]'), await tip('[data-to="25"]')], bold = await tip('[data-to="35"]'), up = (pm) => '+' + (pm - 1000) / 10 + '%';
          if (!new RegExp('Rare Loot Chance Past Depth 20\\s+\\' + up(DEEP.findPm)).test(bold) || !/Death Risk\s+Death Possible/.test(bold) || !/Death Risk\s+No Deaths/.test(tips[1])) fails.push('HU-9 a Depth Limit\'s tooltip leaves out what it gives or costs (H90): ' + JSON.stringify(bold));
          await ready(page);
          tips.push(await tip('.rdy .hp-cell'));
          await back(page);
          if (tips.some((x) => !x) || new Set(tips).size < 3) fails.push('HU-9 the tooltips read ' + JSON.stringify(tips));
        }
        if (runs('HU-11')) {
          const gives = {};
          for (const ground of ['bellstone_cut', 'mosslight_glade']) for (const [k, unit] of [['food', 'HP'], ['drink', 'MP']]) {
            await back(page);
            await pick(page, ground);
            await ready(page);
            await page.waitForTimeout(300);
            const says = await page.evaluate((s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.textContent : ''; }, R + '.hp-cell[data-k="' + k + '"] .hp-gives');
            const full = (await tip('.rdy .hp-cell[data-k="' + k + '"]')).replace(/\s+/g, ' '), n = (new RegExp('^\\+(\\d+) ' + unit + '$').exec(says) || [])[1];
            if (!n || !new RegExp('Restores ' + n + ' ' + unit, 'i').test(full)) fails.push('HU-11 the ' + k + ' reads ' + JSON.stringify([says, full]));
            /* the party's Level 28 against the ground's: the same bite is another number on each, and each is the engine's */
            const base = [...it.s.env.hunt_settings.store.map((x) => x.amount), ...Object.values(CONSUMABLES).map((c) => c.amount)].filter((x) => x > 0);
            gives[k] = (gives[k] || base).filter((x) => supplyOn({ world: { risk: 'steady' }, ground: { id: ground } }, { heroLv: 28 }, k === 'food' ? 'hp' : 'mana', x) === Number(n));
            if (!gives[k].length) fails.push('HU-11 the ' + k + ' on ' + ground + ' is not what the hunt gives there: ' + says);
          }
          await back(page);
        }
        await pick(page, 'bellstone_cut');
        await page.waitForTimeout(400);
        const none = await perf();
        if (!/71,200/.test(own) || !/9,100/.test(own) || /No Record/i.test(own)) fails.push('HU-4 the party\'s own record reads ' + own);
        if (!/No Record Yet/i.test(none) || /\d,\d{3}/.test(none)) fails.push('HU-4 a ground with no record reads ' + none);
      }
      await done('HU-4', it);
    }
    if (runs('HU-5')) await Promise.all(SIZES.map(async (viewport) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height, it = await show(viewport, { now: 'mosslight_glade' }), { page, s } = it;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-5 CONTROL: the window did not open' + size);
      else {
        await page.waitForTimeout(400);
        const from = s.calls.length, foot = await page.evaluate((w) => [...document.querySelectorAll(w + '.hw-hd-foot > button')].filter((b) => b.getClientRects().length && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent), W);
        if (foot.length) fails.push('HU-5 a press on the foot is cut short' + size + ' ' + JSON.stringify(foot));
        await page.click(W + '.hw-hunt-enter');
        const up = await wait(page, (w) => { const e = document.querySelector(w + '.hc'); return !!e && e.getClientRects().length > 0; }, W, 3000);
        await page.waitForTimeout(200);
        await shot(page, 'hunts-iron-' + viewport.width + '-compare');
        if (!up) fails.push('HU-5 the press opened no comparison' + size);
        else {
          const out = await page.evaluate((w) => { const box = document.querySelector(w + '.hc').getBoundingClientRect(); return [...document.querySelectorAll(w + '.hc-do button')].filter((b) => { const r = b.getBoundingClientRect(); return r.top < box.top || r.bottom > box.bottom; }).map((b) => b.textContent); }, W);
          if (out.length) fails.push('HU-5 the comparison\'s presses need a scroll' + size + ' ' + JSON.stringify(out));
          await page.click(W + '.hc [data-hs-act="depth-stay"]');
          await page.waitForTimeout(300);
          if (await seen(page, '.hc')) fails.push('HU-5 Keep Current Hunt left the comparison open' + size);
        }
        const did = acts(s, from);
        if (did.length) fails.push('HU-5 looking at the comparison asked the server' + size + ' ' + JSON.stringify(did));
      }
      await done('HU-5', it);
    }));
    /* no party yet, a ground picked by hand that is neither the last hunted nor the recommended one, then Bring All and Enter: a safe ground is entered, a dangerous one still asks about itself */
    if (runs('HU-54')) for (const two of [[[null, 1280, 593], ['pt-BR', 1280, 593]], [['pl-PL', 1280, 593], [null, 1920, 1080]], [['pl-PL', 393, 659], ['pt-BR', 1366, 641]], [['pt-BR', 360, 740]]]) await Promise.all(two.map(async ([lang, width, height]) => {
      const at = 'HU-54 ' + (lang || 'en') + ' at ' + width + 'x' + height + ': ', st = { bag: [40, 95, 90, 20], store: 97 }, kinds = Object.keys(CONSUMABLES);
      const each = (e, slot) => {
        heldParty({ all: true })(e, slot);
        e.inventory = Object.fromEntries(Array.from({ length: st.bag[slot] || 1 }, (_, i) => ['spare_' + i, 1]));
        e.state = { ...e.state, bank_cap: 100 }; e.depot = { used: st.store, cap: 100, reserved: 0, next: null }; e.bank = { [kinds[0]]: 1 };
      };
      const it = await show({ width, height }, { lang, each, ...(width < 500 ? { phone: true } : {}) }), { page } = it;
      const line = (w) => page.evaluate((q) => {
        const e = [...document.querySelectorAll(q + ' .hw-hd-foot > .hh-intent-msg')].find((x) => x.getClientRects().length), b = e && e.querySelector('.hw-make-room'), go = e && e.parentElement.querySelector('.hw-hunt-enter');
        const inView = (x) => { const r = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); };
        return !e ? null : { says: e.firstChild ? e.firstChild.textContent : '', press: !!b && inView(b), go: inView(go), cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 };
      }, w);
      const want = { null: 'Bag and Storage Nearly Full: Brannoc', 'pt-BR': 'Bolsa e Depósito quase cheios: Brannoc', 'pl-PL': 'Torba i Magazyn prawie pełne: Brannoc' }[lang];
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push(at + 'CONTROL: the window did not open');
      else {
        /* a phone's narrow plates: "Profundidade" ran out of its own (2026-12-29) */
        const out = width < 500 ? await page.evaluate((q) => [...document.querySelectorAll(q + '.hf-risk-go b')].filter((e) => { const k = document.createRange(); k.selectNodeContents(e); const b = k.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect(); return b.left < p.left || b.right > p.right; }).map((e) => e.textContent), W) : [];
        if (out.length) fails.push(at + 'a plate\'s name runs out of it: ' + out.join(', '));
        await wait(page, (q) => !!document.querySelector(q + '.hw-make-room'), W, 60000);   // the other heroes' bags are read after the page opens: over 20 s on a busy machine
        const a = await line(W + '.hw-hunts');
        await shot(page, 'hunts-iron-tight-' + (lang || 'en') + '-' + width);
        if (!a || !a.says.startsWith(want) || !a.says.includes('Maela') || a.says.includes('Aldric') || !a.press || !a.go || a.cut) fails.push(at + 'Hunts reads ' + JSON.stringify(a));
        await ready(page); await page.waitForTimeout(400);
        const b = await line(R);
        await shot(page, 'hunts-iron-tight-prep-' + (lang || 'en') + '-' + width);
        if (!b || !b.says.startsWith(want) || !b.press || !b.go || b.cut) fails.push(at + 'Hunt Preparation reads ' + JSON.stringify(b));
      }
      await done('HU-54', it);
      if (lang || width < 1900) return;
      for (const [name, bag, store, says] of [['a full hero', [40, 100, 90, 20], 100, /^Bag and Storage Full: Brannoc /], ['room in Storage', [40, 100, 90, 20], 50, /^$/]]) {
        Object.assign(st, { bag, store });
        const two = await show({ width, height }, { each });
        if (!two.ok || !(await pick(two.page, 'bellstone_cut'))) fails.push(at + 'CONTROL: ' + name);
        if (name === 'a full hero') await wait(two.page, (q) => !!document.querySelector(q), W + '.hw-make-room', 20000);
        else await wait(two.page, (q) => !!document.querySelector(q), W + '.hw-make-room', 12000);   // nothing may come, however late the other heroes' bags are read
        const got = await two.page.$eval(W + '.hw-hd-foot > .hh-intent-msg', (e) => e.textContent);
        if (!says.test(got)) fails.push(at + name + ' reads ' + JSON.stringify(got));
        await done('HU-54', two);
      }
    }));
    if (runs('HU-53')) for (const viewport of [SIZES[1], { width: 1280, height: 593 }, { width: 393, height: 659 }]) await Promise.all(['wickstead', 'coppercap_warrens'].map(async (ground) => {
      const at = 'HU-53 ' + ground + ' at ' + viewport.width + 'x' + viewport.height, seats = [0];
      const it = await show(viewport, { phone: viewport.width < 500, each: (e, slot) => { Object.assign(e, { hero_slots: [0, 1, 2, 3], account: { ...e.account, max_concurrent: 4 }, name: ['Aldric', 'Brannoc', 'Maela', 'Tamsin'][slot] }); if (seats.length < 2 || !seats.includes(slot)) delete e.party; else Object.assign(e.party, { self_seat: slot, members: e.party.members.filter((m) => seats.includes(m.seat)) }); },
        answer: { hr_hunt_party_invite_own: (b) => { seats.push(b.p_other_slot); return { ok: true, envelope: it.s.next(b.p_slot) }; } } }), { page, s } = it;
      const press = () => page.evaluate((w) => { const g = document.querySelector(w + '.hw-hunt-enter'); return g && g.getClientRects().length ? [g.dataset.hunt, g.textContent] : null; }, W);
      const opened = await page.evaluate((w) => (document.querySelector(w + '.hw-hunt-enter') || { dataset: {} }).dataset.hunt, W);
      if (!it.ok || opened === ground || !(await pick(page, ground))) { fails.push('HU-53 CONTROL: ' + at + ' ' + JSON.stringify([it.ok, opened])); await it.ctx.close(); return; }
      await page.waitForTimeout(300);
      const from = s.calls.length;
      await page.click(W + '.hw-hunt-enter');
      if (!(await wait(page, (w) => /^Bring All/.test((document.querySelector(w + '.hw-hunt-enter') || {}).textContent || ''), W, 4000))) fails.push('HU-53 CONTROL: ' + at + ' does not offer Bring All: ' + JSON.stringify(await press()));
      await page.click(W + '.hw-hunt-enter');
      await wait(page, () => false, null, 2000);
      await shot(page, 'hunts-iron-bring-' + viewport.width + '-' + ground);
      const after = await press(), sent = acts(s, from), went = s.calls.slice(from).filter((c) => /enter|start/.test(c.name) || (c.body && /enter|start/.test(c.body.verb || ''))).map((c) => c.body.p_hunt || JSON.stringify(c.body));
      if (seats.length !== 4 || !after || after[0] !== ground || (ground === 'wickstead' ? went.join() !== ground : went.length || after[1] !== 'Enter Anyway')) fails.push(at + ' was picked and the party reads ' + JSON.stringify({ seats, after, went, sent }));
      await done('HU-53', it);
    }));
    /* a Level 5 party in a fight, to a ground far above it: the comparison's own press is the answer to the warning beside it (H91) */
    if (runs('HU-18')) await Promise.all(['.hc-go', '.hw-hunt-enter', 'friend'].map(async (by) => {
      const it = await show(SIZES[0], { now: 'meadowbrook_thicket', level: 5, alone: by !== 'friend' }), { page, s } = it, press = by === 'friend' ? '.hc-go' : by;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) { fails.push('HU-18 CONTROL: the window did not open'); await it.ctx.close(); return; }
      await page.waitForTimeout(500);
      const from = s.calls.length, read = () => page.evaluate((w) => { const q = (x) => document.querySelector(w + x), up = (e) => !!e && e.getClientRects().length > 0; return { up: up(q('.hc')), go: up(q('.hc-go')) ? q('.hc-go').textContent : '', foot: q('.hw-hunt-enter') ? q('.hw-hunt-enter').textContent : '', ask: up(q('.hc-ask')) ? q('.hc-ask').textContent : '' }; }, W);
      await page.click(W + '.hw-hunt-enter', { clickCount: 2, delay: 30 });
      await page.waitForTimeout(400);
      const open = await read(), early = acts(s, from);
      if (!open.up || early.length) fails.push('HU-18 a double-click on the foot\'s press ' + (early.length ? 'moved the party: ' + JSON.stringify(early) : 'opened no comparison'));
      if (/Anyway/.test(open.go + open.foot) || open.ask) fails.push('HU-18 the comparison asks before it is pressed ' + JSON.stringify(open));
      await page.waitForTimeout(700);
      await page.evaluate((w) => { const l = document.querySelector(w + '.hh-intent-msg'); window.__said = []; new MutationObserver(() => { if (l.textContent) window.__said.push(l.textContent); }).observe(l, { childList: true, characterData: true, subtree: true }); }, W);
      await page.click(W + press);
      await page.waitForTimeout(600);
      const after = await read(), sent = acts(s, from), said = await page.evaluate(() => window.__said);
      if (by !== 'friend' && (!said.some((x) => /Bellstone Cut/.test(x)) || said.some((x) => /home/i.test(x)))) fails.push('HU-18 the party on its way to the new ground reads ' + JSON.stringify(said));
      await shot(page, 'hunts-iron-far-' + by.replace(/\W/g, ''));
      if (by !== 'friend') { if (!sent.length || /Anyway/.test(after.foot)) fails.push('HU-18 one press of ' + press + ' in the comparison did not move the party: ' + JSON.stringify([after, sent])); }
      else {
        if (!after.up || after.go !== 'Enter Anyway' || !/notified/i.test(after.ask) || sent.some((x) => !/party_warn/.test(x))) fails.push('HU-18 a friend under the ground is not asked about in the comparison: ' + JSON.stringify([after, sent]));
        await page.click(W + '.hc [data-hs-act="depth-stay"]');
        await page.waitForTimeout(400);
        const kept = await read();
        if (kept.up || /Anyway/.test(kept.foot)) fails.push('HU-18 Keep Current Hunt left the question on the foot: ' + JSON.stringify(kept));
      }
      await done('HU-18', it);
    }));
    /* a Risk's own answer (in a hunt: when it starts) stands on the head's line: it was a box down the foot's right side for 30 s, over Bold and the press (2026-12-23, played) */
    if (runs('HU-19')) await Promise.all(SIZES.map(async (viewport) => {
      const size = ' at ' + viewport.width + 'x' + viewport.height, it = await show(viewport, { now: 'bellstone_cut', answer: { hr_hunt_depth_limit_set: (b) => { it.s.env.danger = Object.assign({}, it.s.env.danger, { limit: b.p_limit, risk: b.p_limit > 25 ? 'bold' : 'steady' }); return { ok: true, limit: b.p_limit, envelope: it.s.next() }; } } }), { page } = it;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) { fails.push('HU-19 CONTROL: the window did not open' + size); await it.ctx.close(); return; }
      await page.click(W + '[data-to="35"]');
      if (!(await wait(page, (w) => { const l = document.querySelector(w + '.hh-intent-msg[data-of="risk"]'); return !!l && !!l.textContent && l.getClientRects().length > 0; }, W, 4000))) fails.push('HU-19 CONTROL: the Risk press answered nothing' + size + ': ' + JSON.stringify(await page.evaluate((w) => { const l = document.querySelector(w + '.hh-intent-msg'); return [l.textContent, l.getAttribute('data-of')]; }, W)));
      await page.waitForTimeout(500);
      await page.mouse.move(3, 300);
      await page.waitForTimeout(300);
      const under = await page.evaluate((w) => [...document.querySelectorAll(w + '.hf-risk-go, ' + w + '.hw-hd-foot > button, ' + w + '.hf-pen')].filter((b) => b.getClientRects().length).filter((b) => { const r = b.getBoundingClientRect(), l = document.querySelector(w + '.hh-intent-msg').getBoundingClientRect(); return Math.min(r.right, l.right) - Math.max(r.left, l.left) > 1 && Math.min(r.bottom, l.bottom) - Math.max(r.top, l.top) > 1; }).map((b) => b.textContent.trim().slice(0, 40)), W);
      await shot(page, 'hunts-iron-' + viewport.width + '-risk-said');
      if (under.length) fails.push('HU-19 the Risk\'s answer lies over' + size + ' ' + JSON.stringify(under));
      await done('HU-19', it);
    }));
    if (runs('HU-26')) for (const lang of ['pt-BR', 'pl-PL']) {
      const it = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: async (p) => { await iron(p); await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: inHunt(account({ now: 'mosslight_glade' })) }), { page } = it;
      if (!it.up || !(await openWin(page, 'h', 'hunts')) || !(await drawn(page))) fails.push('HU-26 CONTROL: the window did not open ' + lang);
      else for (const tab of ['loot', 'creatures']) {
        await page.click(W + '[data-hs-act="hd-tab"][data-tab="' + tab + '"]');
        if (tab === 'loot') await page.click(W + '.hl-tab[data-tab="materials"]');
        await page.waitForTimeout(300);
        const r = await page.evaluate((w) => {
          const p = document.querySelector(w + '.hw-hd-page'), v = p.getBoundingClientRect(), list = document.querySelector(w + '.hw-hunt-list'), wide = [p, list].map((e) => (e.scrollLeft = 99, e.scrollLeft));
          p.scrollTop = 140;
          const at = [...p.querySelectorAll('.hl-item')].filter((e) => { const b = e.getBoundingClientRect(); return b.top >= v.top - 1 && b.bottom <= v.bottom + 1 && e.contains(document.elementFromPoint(b.left + 12, b.top + b.height / 2)); });
          const sides = [...p.querySelectorAll('*')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > v.right + 1).map((e) => String(e.className).slice(0, 24));
          return { read: at.length, room: Math.round(v.height), wide, sides: sides.slice(0, 4) };
        }, W);
        await shot(page, 'hunts-iron-laptop-' + tab + '-' + lang);
        if ((tab === 'loot' && r.read < 7) || r.wide.some(Boolean) || r.sides.length) fails.push('HU-26 ' + tab + ' at 1366x641 in a hunt ' + lang + ' reads ' + JSON.stringify(r));
      }
      await done('HU-26', it);
    }
    if (runs('HU-46')) for (const [width, lang] of [[1920, 'en'], [1920, 'pt-BR'], [1920, 'pl-PL'], [2560, 'en']]) {
      const at = ' at ' + width + 'x911 in a hunt ' + lang, it = await open({ viewport: { width, height: 911 }, shippedFonts: true, residue: { coach: { read: ['*'] }, hudFolds: { 'hb.second': true } }, before: async (p) => { await iron(p); if (lang !== 'en') await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: inHunt(account({ now: 'mosslight_glade' })) }), { page } = it;
      if (!it.up || !(await openWin(page, 'h', 'hunts')) || !(await drawn(page))) fails.push('HU-46 CONTROL: the window did not open' + at);
      else {
        await page.waitForTimeout(500);
        const r = await page.evaluate((w) => {
          const box = (s) => document.querySelector(s).getBoundingClientRect(), list = box(w + '.hw-hunt-list'), all = [...document.querySelectorAll(w + '.hw-hunt-list .hw-hunt[data-hunt]')];
          return { whole: all.filter((e) => { const b = e.getBoundingClientRect(); return b.height > 8 && b.top >= list.top - 1 && b.bottom <= list.bottom + 1; }).length, cut: all.map((e) => e.querySelector('.hw-hunt-name')).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
            map: Math.round(box(w + '.hmap-frame').width), over: box(w.trim()).bottom > box('.hb-bar').top + 1, out: box(w.trim()).left < 0 || box(w.trim()).right > innerWidth };
        }, W);
        await shot(page, 'hunts-iron-wide-' + width + '-' + lang);
        if (r.whole < 10 || r.cut.length || r.map < 600 || r.over || r.out) fails.push('HU-46 the list' + at + ' reads ' + JSON.stringify(r));
      }
      await done('HU-46', it);
    }
    if (runs('HU-27')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const it = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: async (p) => { await iron(p); if (lang !== 'en') await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: inHunt(account({ now: 'mosslight_glade' })) }), { page } = it;
      if (!it.up || !(await openWin(page, 'h', 'hunts')) || !(await drawn(page))) fails.push('HU-27 CONTROL: the window did not open ' + lang);
      else {
        await page.waitForTimeout(500);
        const look = () => page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), box = (s) => q(s).getBoundingClientRect(), win = box(''), page = box('.hw-hd-page');
          const within = (s, v) => { const b = box(s); return b.height > 8 && b.width > 8 && b.top >= v.top - 1 && b.bottom <= v.bottom + 1 && b.right <= v.right + 1; };
          const over = [...document.querySelectorAll(w + '.hmap-tab, ' + w + '.hi-seat')].map((e) => e.getBoundingClientRect()).some((b, i, l) => i && b.left < l[i - 1].right - 1);
          return { map: !!q('.hmap-frame').getClientRects().length, seen: ['.dp-bar', '.dp-ends', '.hd-read', '.hd-perf'].filter((s) => !within(s, page)), foot: ['.hf-risks', '.hw-hunt-enter', '.hi-party', '.hmap-tabs'].filter((s) => !within(s, win)), over };
        }, W.trim() + ' ');
        const r = await look();
        await shot(page, 'hunts-iron-laptop-overview-' + lang);
        if (r.map || r.seen.length || r.foot.length || r.over) fails.push('HU-27 the Overview at 1366x641 in a hunt ' + lang + ' reads ' + JSON.stringify(r));
        if (lang === 'en') {
          await page.click(W + '[data-hs-act="depth-guide"]');
          const book = await wait(page, (w) => { const e = document.querySelector(w + '.dg-book'); return !!e && e.getBoundingClientRect().width > 600; }, W, 6000);
          if (!book) fails.push('HU-27 the Depth Guide has no room at 1366x641 in a hunt');
          else await page.click(W + '.dg-back');
          await page.setViewportSize(SIZES[0]);
          await page.evaluate(() => { for (const b of document.querySelectorAll('.hb-bar button')) if (['Abilities', 'Combat Rules'].includes(b.textContent.trim())) b.click(); });
          await page.waitForTimeout(700);
          const cap = await page.evaluate((w) => parseFloat(document.querySelector(w).style.maxHeight), W.trim());
          if (!(cap < 450) || !(await look()).map) fails.push('HU-27 at 1366x768 with both rows open the map is gone: ' + cap);
        }
      }
      await done('HU-27', it);
    }
    if (runs('HU-47')) {
      const it = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: async (p) => { await iron(p); }, mutateEnv: inHunt(account({ now: 'mosslight_glade', level: 60 })) }), { page } = it;
      if (!it.up || !(await openWin(page, 'h', 'hunts')) || !(await drawn(page))) fails.push('HU-47 CONTROL: the window did not open');
      else {
        await page.waitForTimeout(500);
        const read = () => page.evaluate((w) => ({ map: !!document.querySelector(w + '.hmap-frame').getClientRects().length, name: document.querySelector(w + '.hw-hd-name').textContent,
          pins: [...document.querySelectorAll(w + '.hmap-pin.is-picked')].map((e) => e.getAttribute('data-hunt')).join() }), W);
        await page.click(W + '[data-hs-act="chart-region"][data-region="barrow_march"]');
        for (const [hunt, name] of [['the_icehouse', 'The Icehouse'], ['the_slake', 'The Slake']]) {
          await pick(page, hunt);
          await page.waitForTimeout(300);
          const r = await read();
          if (r.map) fails.push('HU-47 CONTROL: the map is not hidden');
          if (r.name !== name) fails.push('HU-47 ' + name + ' is pressed and the page reads ' + r.name);
        }
        await shot(page, 'hunts-iron-laptop-turned');
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.waitForTimeout(900);
        const back = await read();
        if (!back.map || back.pins !== 'the_slake') fails.push('HU-47 the map with room again reads ' + JSON.stringify(back));
      }
      await done('HU-47', it);
    }
    if (runs('HU-51')) for (const [w, h] of [[1366, 641], [1280, 593]]) await Promise.all(['en', 'pt-BR', 'pl-PL'].map(async (lang) => {
      const it = await show({ width: w, height: h }, { now: 'bellstone_cut', risk: 'bold', level: 40, lang, known: ['hasks_ford'] }), { page } = it, at = 'HU-51 Bold at ' + w + 'x' + h + ' in a hunt ' + lang;
      {
        if (!(await wait(page, (q) => { const e = document.querySelector(q + '.hf-pen'); return !!e && !e.hidden; }, W, 6000))) fails.push('HU-51 CONTROL: Bold shows no cost ' + lang);
        await page.waitForTimeout(600);
        await page.evaluate(() => document.fonts.ready.then(() => 0));   // a slow machine still draws the wider stand-in letters here
        const r = await page.evaluate((q) => {
          const one = (s) => document.querySelector(q + s), box = (e) => e.getBoundingClientRect(), v = box(one('.hw-hd-page')), win = box(one('.hw-hunt-detail'));
          const inside = (e, o) => { const b = box(e); return b.height > 8 && b.top >= o.top - 1 && b.bottom <= o.bottom + 1 && b.left >= o.left - 1 && b.right <= o.right + 1; };
          const cells = [...document.querySelectorAll(q + '.hf-pen span')].map((e) => { const k = document.createRange(); k.selectNodeContents(e); return k.getBoundingClientRect(); }).filter((b) => b.width), pen = box(one('.hf-pen'));
          const laid = [...document.querySelectorAll(q + '.hw-hd-foot button, ' + q + '.hw-limit-set')].filter((e) => e.getClientRects().length && !one('.hf-pen').contains(e)).filter((e) => { const b = box(e); return b.left < pen.right - 1 && b.right > pen.left + 1 && b.top < pen.bottom - 1 && b.bottom > pen.top + 1; }).map((e) => e.textContent);
          return { page: ['.dp-bar', '.dp-ends', '.hd-read'].filter((s) => !inside(one(s), v)), foot: ['.hf-pen', '.hf-risks', '.hw-hunt-enter'].filter((s) => !inside(one(s), win)), laid,
            cut: [...document.querySelectorAll(q + '.hf-risk-go span')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), close: cells.filter((b, i) => i && b.left < cells[i - 1].right + 4).length };
        }, W.trim() + ' ');
        await shot(page, 'hunts-iron-bold-' + w + '-' + lang);
        if (r.page.length || r.foot.length || r.laid.length || r.cut.length || r.close) fails.push(at + ' reads ' + JSON.stringify(r));
        await page.hover(W + '[data-to="35"]'); await page.waitForTimeout(200);
        const tip = await page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'), edge = e && e.getBoundingClientRect().right; return e ? { rows: e.querySelectorAll('.is-row').length, past: [...e.querySelectorAll('.is-row')].filter((x) => { const k = document.createRange(); k.selectNodeContents(x); return k.getBoundingClientRect().right > edge - 4; }).map((x) => x.textContent) } : null; });
        await shot(page, 'hunts-iron-bold-tip-' + w + '-' + lang);
        if (!tip || tip.rows < 6 || tip.past.length) fails.push(at + ': a value of Bold\'s tooltip stands past its edge ' + JSON.stringify(tip));
      }
      await done('HU-51', it);
    }));
    if (runs('HU-50')) for (const [lang, width, height] of [['pt-BR', 1280, 593], ['pl-PL', 1280, 593], ['pt-BR', 1366, 641], ['pl-PL', 1366, 641]]) {
      const it = await show({ width, height }, { lang, half: true }), { page } = it;
      if (!it.ok || !(await pick(page, 'coppercap_warrens'))) fails.push('HU-50 CONTROL: the window did not open in ' + lang);
      else {
        await page.waitForTimeout(500);
        await shot(page, 'hunts-iron-small-' + width + '-' + lang);
        const r = await page.evaluate((w) => { const vis = (e) => e.getClientRects().length > 0, box = (e) => e.getBoundingClientRect(), all = (q) => [...document.querySelectorAll(w + q)].filter(vis), win = box(document.querySelector(w + '.hs-win-body')), name = box(document.querySelector(w + '.hw-hd-name'));
          const tabs = all('.hw-hd-tab'), regions = all('.hmap-tabs > *'), page = box(document.querySelector(w + '.hw-hunt-detail'));
          return { off: tabs.filter((e) => box(e).right > page.right + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), over: regions.filter((e) => { const b = box(e); return b.right > name.left && b.left < name.right && b.bottom > name.top && b.top < name.bottom; }).map((e) => e.textContent), cut: regions.filter((e) => e.scrollWidth > e.clientWidth + 1 || box(e).right > win.right).map((e) => e.textContent), tabs: tabs.length, regions: regions.length }; }, W);
        if (r.tabs < 5) fails.push('HU-50 CONTROL: ' + JSON.stringify(r));
        if (r.off.length || r.over.length || r.cut.length) fails.push('HU-50 at ' + width + 'x' + height + ' in ' + lang + ': ' + JSON.stringify(r));
      }
      await done('HU-50', it);
    }
    if (runs('HU-52')) {
      const it = await show(SIZES[1], { now: 'mosslight_glade', risk: 'bold', known: ['bellstone_cut'] }), { page } = it;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-52 CONTROL: the window did not open');
      else {
        await page.click(W + '.hw-hunt-enter');
        await wait(page, (w) => !!document.querySelector(w + '.hc-table') && document.querySelector(w + '.hc-table').childElementCount > 1, W, 5000);
        const depths = await page.evaluate((w) => { const e = document.querySelector(w + '.hc-table'); return e ? e.innerText.match(/\d+\/\d+/g) : null; }, W);
        await shot(page, 'hunts-iron-bold-compare');
        if (!depths || depths.length !== 3 || depths.some((x) => !/\/35$/.test(x))) fails.push('HU-52 switching with a Depth Limit of 35 the comparison counts ' + JSON.stringify(depths));
      }
      await done('HU-52', it);
    }
    if (runs('HU-49')) for (const [id, seats, room] of [['a full bag', [['Brannoc', 'bag_full'], ['Tyler', 'bag_full']], true], ['an away hero', [['Brannoc', 'away']], false], ['a full bag of another player', [['Brannoc', 'bag_full']], false]]) {
      const refuse = () => ({ ok: false, error: 'not_ready', seats: seats.map(([name, error]) => ({ name, error })) });
      const it = await show(SIZES[1], { both: true, answer: { hr_hunt_party_start: refuse, hr_hunt_enter: refuse } }), { page } = it, F = W + '.hw-hd-foot > .hh-intent-msg';
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-49 CONTROL: the window did not open');
      else {
        for (let i = 0; i < 2 && !(await page.evaluate((q) => /Hunt not started/.test(document.querySelector(q).textContent), F)); i++) { await page.click(W + '.hw-hunt-enter'); await page.waitForTimeout(900); }
        await (room ? wait(page, (q) => !!document.querySelector(q + ' .hw-make-room'), F, 5000) : page.waitForTimeout(600));   // its module comes with the first such answer
        const said = await page.evaluate((q) => { const e = document.querySelector(q), b = e.querySelector('.hw-make-room'), r = b && b.getBoundingClientRect(); return { says: e.textContent, press: b ? b.textContent : null, seen: !!b && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }; }, F);
        await shot(page, 'hunts-iron-refused-' + id.replace(/ /g, '-'));
        if (!/Hunt not started/.test(said.says)) fails.push('HU-49 CONTROL: ' + id + ' reads ' + JSON.stringify(said));
        else if (room ? said.press !== 'Sell Spare Gear' || !said.seen : said.press !== null) fails.push('HU-49 ' + id + ' reads ' + JSON.stringify(said));
        else if (room) {
          await page.click(F + ' .hw-make-room');
          if (!(await wait(page, () => { const b = document.querySelector('[data-hs-win="all-heroes"] [data-tab="gear"], [data-hs-win="all-heroes"] [data-v="gear"]'); return !!b && /true/.test(b.getAttribute('aria-selected') || b.getAttribute('aria-pressed') || ''); }, null, 8000))) fails.push('HU-49 Sell Spare Gear does not open All Heroes on Gear: ' + await page.evaluate(() => { const w = document.querySelector('[data-hs-win="all-heroes"]'); return w ? w.innerHTML.slice(0, 900) : 'no window'; }));
          await shot(page, 'hunts-iron-refused-all-heroes');
        }
      }
      await done('HU-49', it);
    }
    if (runs('HU-48')) for (const lang of [null, 'pt-BR', 'pl-PL']) {
      const it = await show({ width: 955, height: 936 }, { lang, half: true }), { page } = it, at = 'HU-48 ' + (lang || 'en') + ': ';
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push(at + 'CONTROL: the window did not open');
      else {
        await ready(page);
        const r = await page.evaluate((w) => [...document.querySelectorAll(w + '.rdy-party .hw-after-gold')].filter((e) => e.getClientRects().length).map((e) => { const i = e.querySelector('input'); i.value = '1000000'; const b = e.closest('.rdy-party').getBoundingClientRect(), u = e.lastElementChild.getBoundingClientRect(); return { past: Math.round(u.right - b.right), typed: Math.round(i.clientWidth), wide: Math.round(b.width) }; }), W);
        await shot(page, 'hunts-iron-half-reserve-' + (lang || 'en'));
        if (process.env.HU_SAY) console.log(at, JSON.stringify(r));
        if (r.length !== 1 || r.some((x) => x.past > 0 || x.typed < 56)) fails.push(at + 'the Gold Reserve stands ' + JSON.stringify(r));
      }
      await done('HU-48', it);
    }
    if (runs('HU-10')) await Promise.all([true, false].map(async (said) => {
      const it = await show(SIZES[1], said ? { both: true, answer: { hr_hunt_log: () => ({ ok: true, kills: { 0: { carrion_crow: 6420, walking_vine: 1 }, 1: { carrion_crow: 6420, glade_poacher: 9 } }, found: { mill_cellar: ['bones', 'iron_helm_fine', 'iron_helm_fitted'] } }) } } : {}), { page } = it, words = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean), W + sel);
      const tab = async (k) => { await page.click(W + '[data-hs-act="hd-tab"][data-tab="' + k + '"]'); await page.waitForTimeout(300); };
      if (!it.ok) { fails.push('HU-10 CONTROL: the window did not open'); await it.ctx.close(); return; }
      await pick(page, 'mosslight_glade');
      await tab('creatures');
      const kills = await words('.hi-mon-kills'), met = await words('.hi-met');
      await shot(page, 'hunts-iron-kills-' + said);
      await tab('loot');
      const tabs = await words('.hl-tab:not([data-tab="seals"]) i');
      if (said) {
        if (!kills.includes('6,420 Kills') || !kills.includes('1 Kill') || !kills.includes('0 Kills') || !kills.includes('Undiscovered') || !/^3\/\d+ Discovered$/i.test(met[0] || '')) fails.push('HU-10 the kills read ' + JSON.stringify([kills, met]));
        await page.click(W + '.hl-tab[data-tab="materials"]');
        await page.waitForTimeout(200);
        const had = await page.evaluate((w) => [...document.querySelectorAll(w + '.hl-item.is-had')].map((e) => e.dataset.item), W);
        await shot(page, 'hunts-iron-obtained');
        /* a cut (a Fine or Fitted piece) is its base obtained, once */
        await page.click(W + '.hl-tab[data-tab="gear"]');
        await page.waitForTimeout(200);
        const worn = await page.evaluate((w) => [...document.querySelectorAll(w + '.hl-item.is-had')].map((e) => e.dataset.item), W);
        if (worn.join() !== 'iron_helm') fails.push('HU-10 a Fine Iron Helm obtained reads ' + JSON.stringify(worn));
        if (had.join() !== 'bones' || !tabs.some((x) => /^1\/\d+$/.test(x))) fails.push('HU-10 the items obtained read ' + JSON.stringify([had, tabs]));
      } else if (kills.length || met.length || tabs.some((x) => x.includes('/'))) fails.push('HU-10 with no answer the tabs say ' + JSON.stringify([kills, met, tabs]));
      await ready(page);
      const cost = await words('.rdy .rdy-cost');
      if (!/1,240 gp\/h$/.test(cost[0] || '')) fails.push('HU-10 the supply cost reads ' + JSON.stringify(cost));
      await done('HU-10', it);
    }));
    if (runs('HU-29')) {
      const it = await show({ width: 1366, height: 641 }, { bars: true, after: true }), { page } = it;
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) fails.push('HU-29 CONTROL: the window did not open');
      else {
        await page.click(W + '[data-hs-act="hd-tab"][data-tab="loot"]');
        await page.waitForTimeout(400);
        const r = await page.evaluate((w) => {
          const page = document.querySelector(w + '.hw-hd-page'), box = page.getBoundingClientRect(), arrow = document.querySelector(w + '.hf-more').getBoundingClientRect();
          const lum = (c) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const [r, g, b] = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
          const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); }, root = getComputedStyle(document.documentElement), k = (n) => root.getPropertyValue(n).trim();
          const thumb = getComputedStyle(page, '::-webkit-scrollbar-thumb').backgroundColor, own = getComputedStyle(page), bed = getComputedStyle(page, '::-webkit-scrollbar-track').backgroundColor;
          return { over: page.scrollHeight > page.clientHeight + 2, bar: page.offsetWidth - page.clientWidth, edge: Math.abs(arrow.top - box.bottom), wide: arrow.width >= box.width - 1,
            ours: own.scrollbarWidth === 'auto' && own.scrollbarColor === 'auto', slot: ratio(thumb, bed), dark: ratio(thumb, k('--k-body')), paper: ratio(k('--m-ink-2'), k('--m-paper-3')) };
        }, W);
        await shot(page, 'hunts-iron-scroll-bar');
        if (!r.over || !r.ours || r.bar !== 10 || r.edge > 1 || !r.wide || r.slot < 6 || r.dark < 4.5 || r.paper < 3) fails.push('HU-29 the scroll bar on the Loot page ' + JSON.stringify(r));
      }
      await done('HU-29', it);
    }
    if (runs('HU-31')) {
      const it = await show({ width: 1366, height: 768 }, { bars: true, after: true, falls: true }), { page, s } = it;
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) fails.push('HU-31 CONTROL: the window did not open');
      else {
        await ready(page);
        await page.waitForTimeout(400);
        const read = () => page.evaluate((w) => [...document.querySelectorAll(w + '.rdy .hw-after-party')].filter((e) => e.getClientRects().length).map((e) => {
          const b = [...e.querySelectorAll('button')], cut = [...e.children].some((x) => x.scrollWidth > x.clientWidth + 1) || Math.abs(b[0].getBoundingClientRect().top - b[1].getBoundingClientRect().top) > 1;
          return e.firstElementChild.textContent + ':' + b.map((x) => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '+' : '') + (x.disabled ? 'x' : '')).join('|') + (cut ? ' CUT' : '');
        }), W);
        const rows = await read(), from = s.calls.length;
        await page.evaluate((w) => document.querySelector(w + '.rdy .hw-after-party').scrollIntoView({ block: 'center' }), W);
        await shot(page, 'hunts-iron-party-lines');
        const want = ['When Stamina or Supplies Run Out:Keep Hunting+|Everyone Returns', 'When a Hero Dies or a Bag Fills:Keep Hunting+|Everyone Returns'];
        if (JSON.stringify(rows) !== JSON.stringify(want)) fails.push('HU-31 Completion Settings reads ' + JSON.stringify(rows));
        await page.click(R + '[data-hs-act="after-down"][data-value="off"]').catch(() => {});
        await page.waitForTimeout(500);
        const sent = s.calls.slice(from).filter((c) => /_together_set$/.test(c.name));
        if (sent.length !== 1 || sent[0].name !== 'hr_party_fall_together_set' || !sent[0].body || sent[0].body.p_on !== true) fails.push('HU-31 Everyone Returns sent ' + JSON.stringify(sent));
      }
      await done('HU-31', it);
    }
    if (runs('HU-32')) {
      const it = await show(SIZES[0], { dry: true }), { page } = it;
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-32 CONTROL: the window did not open');
      else {
        await ready(page);
        await wait(page, (w) => [...document.querySelectorAll(w + '.hp-need')].some((e) => e.getClientRects().length), W, 6000);
        /* the line of a hero with food in Storage and food off the bar, on a copy the page does not repaint */
        const r = await page.evaluate((w) => {
          const li = document.querySelector(w + '.rdy .hp-need').cloneNode(true), [who, says, does] = li.children;
          who.textContent = 'Aldric · Food'; says.textContent = 'Not on the Action Bar: Cooked Shark ×2,000';
          does.innerHTML = ['Withdraw 43 Cooked Shrimp', 'Withdraw 19 Cooked Lobster', 'Add to Action Bar'].map((x) => '<button type="button" class="hh-tool is-link hw-before-take">' + x + '</button>').join('');
          document.querySelector(w + '.rdy-sups .hi-lines').append(li);
          const b = says.getBoundingClientRect(), box = li.getBoundingClientRect();
          return { words: Math.round(b.width), lines: Math.round(b.height / parseFloat(getComputedStyle(says).lineHeight)), out: [...does.children].filter((x) => { const q = x.getBoundingClientRect(); return q.top < b.bottom - 1 || q.right > box.right + 1 || q.bottom > box.bottom + 1; }).length };
        }, W);
        if (r.words < 200 || r.lines > 2 || r.out) fails.push('HU-32 the line of three presses is drawn ' + JSON.stringify(r));
      }
      await done('HU-32', it);
    }
    if (runs('HU-33')) {
      const it = await show(SIZES[0], { bars: true, each: (e) => { e.blessings = { tiers: [{ tier: 1, permille: 500, price: 0, held: false }], permille: 0, free_until: 30 }; } }), { page } = it, up = (id) => wait(page, (k) => !!document.querySelector('[data-hs-win="' + k + '"]:not(.is-leaving)'), id, 8000);
      const cell = async (k) => { await ready(page); await page.waitForTimeout(300); await page.click(W + '.rdy-sups > :first-child .hp-cell[data-k="' + k + '"]', { timeout: 4000 }).catch((e) => fails.push('HU-33 ' + k + ': ' + e.message.split('\n')[0])); };
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-33 CONTROL: the window did not open');
      else {
        await cell('food');
        await page.click('.hw-menu [data-hs-act="rule"]', { timeout: 4000 }).catch((e) => fails.push('HU-33 ' + e.message.split('\n')[0]));
        const opened = await up('configure-action') && await wait(page, () => /Food and Drink/i.test((document.querySelector('[data-hs-win="configure-action"] [aria-selected="true"]') || {}).textContent || ''), null, 8000);
        await shot(page, 'hunts-iron-food-pressed');
        if (!opened) fails.push('HU-33 a press on the Food opens ' + await page.evaluate(() => [...document.querySelectorAll('[data-hs-win]')].map((e) => e.getAttribute('data-hs-win') + ' ' + ((e.querySelector('[aria-selected="true"]') || {}).textContent || '')).join()));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        if (!(await page.$(W + '.hw-hunts'))) await openWin(page, 'h', 'hunts');
        await cell('bless');
        if (!(await up('shop')) || !(await wait(page, () => /Blessings/.test(document.querySelector('[data-hs-win="shop"]').textContent), null, 8000))) fails.push('HU-33 a press on the Blessing does not open the Shop\'s Blessings');
      }
      await done('HU-33', it);
    }
    if (runs('HU-34')) {
      const it = await show(SIZES[0], { each: heldParty({ all: true }) }), { page, s } = it, up = (id) => wait(page, (k) => !!document.querySelector('[data-hs-win="' + k + '"]:not(.is-leaving)'), id, 8000);
      const menu = () => page.evaluate(() => { const m = document.querySelector('.hw-menu'); return m && m.getClientRects().length ? [...m.children].map((e) => e.textContent.trim()).join('|') : ''; });
      const card = async (n) => { await page.click(W + '.hi-seat:nth-child(' + n + ')', { timeout: 4000 }).catch((e) => fails.push('HU-34 card ' + n + ': ' + e.message.split('\n')[0])); await page.waitForTimeout(300); };
      if (!it.ok || !(await pick(page, 'mosslight_glade'))) fails.push('HU-34 CONTROL: the window did not open');
      else {
        await card(1);
        if (await menu() !== 'Aldric|Inventory|Loadouts|Character|Talents|Work') fails.push('HU-34 the leader\'s card offers ' + JSON.stringify(await menu()));
        await page.keyboard.press('Escape');
        await card(2);
        await shot(page, 'hunts-iron-hero-card');
        if (await menu() !== 'Brannoc|Inventory|Loadouts|Character|Talents|Work|Remove from Party') fails.push('HU-34 a hero\'s card offers ' + JSON.stringify(await menu()));
        else {
          const from = s.calls.length, went = () => s.calls.slice(from).filter((c) => /kick|party_leave/.test(c.name)).map((c) => c.name + ' ' + c.body.p_seat);
          await page.click('.hw-menu [data-hs-act="remove"]');
          for (let i = 0; i < 60 && !went().length; i++) await page.waitForTimeout(100);
          if (went().length !== 1 || !/kick.* 1$/.test(went()[0])) fails.push('HU-34 Remove from Party sent ' + JSON.stringify(went()));
        }
        await card(4);
        if (await menu() || !(await up('hunt-party'))) fails.push('HU-34 another player\'s card does not open the Party window ' + JSON.stringify(await menu()));
      }
      await done('HU-34', it);
    }
    if (runs('HU-35')) {
      const it = await show(SIZES[0], { bars: true, each: (e, slot) => { heldParty({ all: true })(e, slot); e.inventory = Object.assign({}, e.inventory, { cooked_trout: 40 }); } }), { page, s } = it, all = R + '.hp-all';
      if (!it.ok || !(await pick(page, 'bellstone_cut'))) fails.push('HU-35 CONTROL: the window did not open');
      else {
        await ready(page);
        await wait(page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, all, 8000);
        await shot(page, 'hunts-iron-add-to-all');
        const lines = await page.evaluate((w) => [...document.querySelectorAll(w + '.rdy .hp-need [data-hs-act="before-bar"][data-item]')].filter((b) => b.getAttribute('data-item')).length, W), from = s.calls.length;
        const went = () => s.calls.slice(from).filter((c) => c.name === 'hr_action_set_options').map((c) => c.body.p_slot + ' ' + (c.body.p_opts.slots || []).some((x) => x && x.action.id === 'cooked_trout'));
        await page.click(all, { timeout: 4000 }).catch((e) => fails.push('HU-35 ' + e.message.split('\n')[0]));
        for (let i = 0; i < 80 && went().length < lines; i++) await page.waitForTimeout(100);
        if (lines < 2 || went().sort().join() !== Array.from({ length: lines }, (_, i) => i + ' true').join()) fails.push('HU-35 ' + lines + ' lines sent ' + JSON.stringify(went()));
      }
      await done('HU-35', it);
    }
    if (runs('HU-36')) {
      const it = await show(SIZES[0], {}), { page } = it, bar = W + '.hd-depth .dp-bar';
      const read = () => page.evaluate((w) => ({ note: document.querySelector(w + '.hd-note').textContent, at: document.querySelector(w + '.hd-read b').textContent }), W);
      if (!it.ok || !(await pick(page, 'mosslight_glade')) || !(await wait(page, (q) => !!document.querySelector(q) && !!document.querySelector(q).dpBar, bar, 8000))) fails.push('HU-36 CONTROL: the window did not open');
      else {
        const was = await read(), n = await page.evaluate((w) => (/^\d+/.exec(document.querySelector(w + '[data-read="start"] b').textContent) || [])[0], W);
        if (!n || was.note || was.at !== 'Depth ' + n) fails.push('HU-36 the bar says ' + JSON.stringify(was));
        await page.click(bar + ' canvas', { position: { x: 6, y: 8 } });
        const over = await read();
        if (over.at !== 'Depth 1' || over.note === was.note) fails.push('HU-36 a hover reads ' + JSON.stringify(over));
        await page.evaluate((q) => document.querySelector(q).dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })), bar);
        await page.mouse.move(4, 4); await page.waitForTimeout(300);
        const now = await read(), look = await page.evaluate((q) => { const e = document.querySelector(q); return [e.getAttribute('role'), e.tabIndex, getComputedStyle(e.querySelector('canvas')).cursor].join(); }, bar);
        if (JSON.stringify(now) !== JSON.stringify(was) || look !== 'img,-1,auto') fails.push('HU-36 pressed, the bar reads ' + JSON.stringify([now, look]));
      }
      await done('HU-36', it);
    }
    if (runs('HU-23')) {
      const odds = [];
      for (const events of [false, true]) {
        const it = await show(SIZES[0], { events }), { page } = it, tab = async (k) => { await page.click(W + '[data-hs-act="hd-tab"][data-tab="' + k + '"]'); await page.waitForTimeout(300); };
        if (!it.ok || !(await pick(page, 'mosslight_glade'))) { fails.push('HU-23 CONTROL: the window did not open'); await it.ctx.close(); continue; }
        if (events) await page.waitForSelector(W + '.hw-boss', { timeout: 20000 }).catch(() => {});   // his panel's words load after the window: a busy machine read the first tab before them
        for (const k of TABS) {
          await tab(k);
          const r = await page.evaluate((w) => {
            const list = document.querySelector(w + '.hw-hunt-list').getBoundingClientRect(), whole = (e) => { const b = e.getBoundingClientRect(); return e.getClientRects().length > 0 && b.top >= list.top - 1 && b.bottom <= list.bottom + 1; };
            const map = document.querySelector(w + '.hmap-sheet').getBoundingClientRect(), box = document.querySelector(w + '.hw-boss'), up = !!box && box.getClientRects().length > 0;
            return { up, left: up && box.getBoundingClientRect().right <= map.left, presses: [...document.querySelectorAll(w + '.hw-boss button')].filter((b) => b.getClientRects().length).map((b) => b.textContent),
              rows: new Set([...document.querySelectorAll(w + '.hw-boss button')].filter((b) => b.getClientRects().length).map((b) => Math.round(b.getBoundingClientRect().top))).size,
              grounds: [...document.querySelectorAll(w + '.hw-hunt')].filter(whole).length };
          }, W);
          if (r.up !== events || (events && (!r.left || r.presses.join() !== 'Claim Rewards,Enter' || r.rows !== 1 || r.grounds < 2))) fails.push('HU-23 on ' + k + ' ' + (events ? 'with' : 'without') + ' the event the window reads ' + JSON.stringify(r));
        }
        /* the ground's own event is the first line of its page: it stood under the depths and the records, below the page's edge at 1440x900 (seen 2026-12-23) */
        await tab('overview');
        const said = await page.evaluate((w) => { const e = document.querySelector(w + '.hw-hd-event'), v = document.querySelector(w + '.hw-hd-page').getBoundingClientRect(), b = e && e.getBoundingClientRect(); return e ? { text: e.textContent, first: b.height > 0 && b.top >= v.top - 1 && b.top < v.top + 40 } : null; }, W);
        if (events ? !said || !said.first || !/^\+25% Rare Drop Chance this weekend Ends in /.test(said.text) : said) fails.push('HU-23 the ground\'s page says of its weekend ' + JSON.stringify(said));
        await shot(page, 'hunts-iron-events-' + events);
        await tab('loot');
        await page.click(W + '.hl-tab[data-tab="rares"]');
        await page.waitForTimeout(200);
        odds.push(await page.evaluate((w) => Object.fromEntries([...document.querySelectorAll(w + '.hl-item')].map((e) => [e.dataset.item, ((x) => (/%/.test(x) ? parseFloat(x) / 100 : 1 / Number((x.match(/([\d,]+)\D*$/) || [])[1]?.replace(/,/g, ''))))(e.querySelector('small').textContent)])), W));
        await done('HU-23', it);
      }
      /* his panel's file comes late and takes the list's room: the ground the window opened on still stands whole in the list (2026-12-31) */
      {
        const it = await show(SIZES[0], { events: true, slow: /world-boss-pane\.js/ }), { page } = it, late = it.ok && !(await seen(page, '.hw-boss'));
        await page.waitForSelector(W + '.hw-boss', { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(400);
        const r = await page.evaluate((w) => { const l = document.querySelector(w + '.hw-hunt-list').getBoundingClientRect(), e = document.querySelector(w + '.hw-hunt[aria-selected="true"]'), b = e && e.getBoundingClientRect();
          return b && { ground: e.dataset.hunt, whole: b.top >= l.top - 1 && b.bottom <= l.bottom + 1, at: [b.top, b.bottom, l.top, l.bottom].map(Math.round) }; }, W);
        if (!late) fails.push('HU-23 CONTROL: his panel was there before the window stood');
        if (!r || !r.whole) fails.push('HU-23 once his panel has come the ground the window opened on stands outside the list: ' + JSON.stringify(r));
        await done('HU-23', it);
      }
      /* a hero at a job: the reason, and Stop Job right under it, whole and inside the window (2026-12-27: the reason stood alone) */
      const it = await show(SIZES[0], { events: true, busy: true }), { page } = it;
      if (!it.ok || !(await page.waitForSelector(W + '.hw-boss-stops button:not([hidden])', { timeout: 20000 }).catch(() => null))) fails.push('HU-23 his door has no Stop Job for a hero at a job');
      else {
        const r = await page.evaluate((w) => { const at = (q) => document.querySelector(w + q).getBoundingClientRect(), stop = document.querySelector(w + '.hw-boss-stops button:not([hidden])'), b = stop.getBoundingClientRect(), why = at('.hw-boss-why'), win = at('.hw-boss-host'); return { says: document.querySelector(w + '.hw-boss-why').textContent, press: stop.textContent, under: Math.round(b.top - why.bottom), inside: b.left >= win.left && b.right <= win.right && b.bottom <= win.bottom + 1 }; }, W);
        if (!/Mine Copper Ore/.test(r.says) || r.press !== 'Stop Job' || r.under < 0 || r.under > 12 || !r.inside) fails.push('HU-23 with a hero at a job his door reads ' + JSON.stringify(r));
        await shot(page, 'hunts-iron-boss-held');
      }
      await done('HU-23', it);
      const up = Object.keys(odds[0] || {}).map((id) => (odds[1] || {})[id] / odds[0][id]).filter(Number.isFinite);
      if (!up.some((x) => Math.abs(x - 1.25) < 0.05) || up.some((x) => x < 0.99 || x > 1.35)) fails.push('HU-23 the weekend\'s Rares read ' + JSON.stringify(odds));
    }
    if (runs('HU-8')) {
      const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: account() });
      if (!up || !(await openWin(page, 'h', 'hunts'))) fails.push('HU-8 the live window did not open');
      else {
        const r = await page.evaluate((w) => ({ rows: document.querySelectorAll(w + '.hw-hunt').length, iron: document.querySelectorAll('.hw-hunts.is-iron, .hmap, .hd-depth').length, sheet: !!document.querySelector('link[href*="hunts-iron.css"]') }), W);
        if (!r.rows || r.iron || r.sheet) fails.push('HU-8 with the switch off the window is not the live one: ' + JSON.stringify(r));
      }
      await ctx.close();
    }
  });
}

/* a planted src judged by the pure rules alone: its own copy, for a module once read is never read again */
async function planted(over) {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-hunts-iron-'));
  try {
    cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor([\\/]|$)/.test(p.slice(ROOT.length)) });
    for (const [f, text] of Object.entries(over)) writeFileSync(join(tmp, f), text);
    return await pure(tmp);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const MUTANTS = [
  ['HU-55 a shut Tower stands first', 'src/styles/hunts-iron.css', '.hi-tower.is-shut { order: 1;', '.hi-tower.is-shut { order: 0;'],
  ['HU-55 the tutorial\'s ground takes a Depth Limit', 'src/styles/hunts-iron.css', '.hw-hunt-detail[data-tutorial] :is(', '.hw-hunt-detail[data-none] :is('],
  ['HU-55 the tutorial\'s ground sells its pay', 'src/shell/windows/hunts-iron.js', 'if (r.tutorial) return tipCard(', 'if (false) return tipCard('],
  ['HU-55 the Tower\'s floors go unsaid', 'src/shell/windows/hunts-iron.js', "t('ascent.tower_floors', { top: whole(tw.rules.floorTop) })", "''"],
  ['HU-55 the Tower is offered before its Level', 'src/shell/windows/hunts-iron.js', 'gate.level < gate.need;', 'false;'],
  ['HU-55 the deepest Depth is the last mode\'s', 'src/shell/windows/hunt-chart.js', 'Math.max(...all)', 'all[0]'],
  ['HU-41 the best XP is a bare number', 'src/shell/windows/hunts-iron.js', "t('depth.best_xph')", "''"],
  ['HU-54 a party goes with no room, unsaid', 'src/shell/windows/hunts.js', "sc.going = page && !now && !follower ?", "sc.going = false ?"],
  ['HU-54 room in Storage is not counted', 'src/shell/windows/company-pane.js', "(lootRoomOf(h) || {}).near", "(lootRoomOf(h) || {}).used > 80"],
  ['HU-53 a party just formed starts on the advice', 'src/shell/windows/hunt-scratch.js', 'if (own && !PARTY_SCRATCH.has(party.id))', 'if (false)'],
  ['HU-16 the longest ground is cut beside a wide scrollbar', 'src/styles/hunts-iron.css', 'letter-spacing: .02em; color: var(--k-value); white-space: normal;', 'letter-spacing: .02em; color: var(--k-value); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'],
  ['HU-30 the party waits for its heroes at jobs', 'src/shell/stop-jobs.js', "!heroes.includes(cs) ? heroes : [];", "false ? heroes : [];"],
  ['HU-30 the heroes leave and nobody starts', 'src/shell/stop-jobs.js', "if (r && r.ok) go(true);", ""],
  ['HU-30 the press looks for a Start the hero on screen does not have', 'src/shell/windows/hunts.js', "(left) => enterOn(on, left)", "() => enterOn(on)"],
  ['HU-30 the page stays on the hero at its job', 'src/shell/windows/hunts.js', "if (shown.character !== cs && ctx.goTo) ctx.goTo(cs.slot, 'hunts');", ""],
  ['HU-28 a leader in training is told nothing', 'src/shell/stop-jobs.js', "line(first, v.only || yard,", "line(first, v.only,"],
  ['HU-28 the job waits behind the training', 'src/shell/stop-jobs.js', "line(second, v.only ? '' : v.job,", "line(second, v.only || v.yard ? '' : v.job,"],
  ['HU-28 no next hunt can be set during training', 'src/shell/windows/hunts.js', "yard ? 'plan-here' : ''", "''"],
  ['HU-28 a next hunt set reads as if it starts by itself', 'src/shell/stop-jobs.js', 'co && hunt && co.planHunt === hunt', 'false'],
  ['HU-28 the reason stands away from Start', 'src/styles/hunts-iron.css', '.hw-hd-foot > .hw-enter-holds { order: 1;', '.hw-hd-foot > .hw-enter-holds { order: -1;'],
  ['HU-27 the map keeps a small laptop\'s page narrow', 'src/shell/window-fit.js', 'const SQUAT_PX = 700;', 'const SQUAT_PX = 0;'],
  ['HU-51 a long value leaves the tooltip', 'src/styles/iron.css', 'flex: 0 99 auto; text-align: left;', 'flex: none;'],
  ['HU-51 a death\'s costs stand over the plates again', 'src/styles/hunts-iron.css', '.hf-pen:not([hidden]) { position: absolute; left: calc(100% + 4 * var(--m-ap)); bottom: calc(18.5 * var(--m-ap));', '.hf-pen:not([hidden]) { position: static;'],
  ['HU-52 the comparison counts to 20 on Bold', 'src/shell/windows/hunt-compare.js', '? ofDepths(n, most)', '? ofDepths(n)'],
  ['HU-50 the longer languages\' region tabs stand wide', 'src/styles/hunts-iron.css', '.is-iron .hmap-tab { padding-inline: 0; letter-spacing: 0; }', '.is-iron .hmap-tab { }'],
  ['HU-48 the Gold Reserve has no room for its number', 'src/styles/hunt-ready.css', '.hw-after-gold > input { width: 96px;', '.hw-after-gold > input { width: 40px;'],
  ['HU-49 a full bag\'s refusal has no way out', 'src/shell/make-room.js', 'if (!last || !sc.msg || last.said !== sc.msg) return null;', 'return null;'],
  ['HU-47 a hidden map keeps another region\'s grounds', 'src/shell/windows/hunt-map.js', 'if (!w || !h) { st.L = null; return; }', 'if (!w || !h) return;'],
  ['HU-27 a 1366x768 screen loses its map', 'src/shell/window-fit.js', 'const SQUAT_PX = 700;', 'const SQUAT_PX = 800;'],
  ['HU-27 the page keeps one column', 'src/styles/hunts-iron.css', '[data-pane="overview"] > * { grid-column: 2; }', '[data-pane="overview"] > * { grid-column: 1 / 3; }'],
  ['HU-26 the Loot page is all head on a small laptop', 'src/styles/hunts-iron.css', '.is-iron.is-low .hl-head { position: static; }', '.is-iron.is-low .hl-head { position: sticky; }'],
  ['HU-1 the wide window is given to no screen', 'src/data/shell-windows.js', "id: 'hunts', size: 'l', bigWidth: 2160,", "id: 'hunts', size: 'l',"],
  ['HU-2 the names never move off each other', 'src/shell/windows/hunt-map.js', 'const all = pins.map((p) => { const spots = spotsFor(p, s, busy);', 'const all = pins.map((p) => { const spots = spotsFor(p, s, busy).slice(0, 1);'],
  ['HU-17 what a death takes keeps one line in every language', 'src/styles/hunts-iron.css', 'min-content; align-items: start; column-gap: calc(2 * var(--m-ap)); white-space: normal; }', 'min-content; }'],
  ['HU-16 the focus a window puts opens a tooltip', 'src/shell/windows/depth-bits.js', 'if (stepped(el.ownerDocument)) on();', 'on();'],
  ['HU-16 a pointer at rest opens a tooltip', 'src/shell/windows/depth-bits.js', "() => el.addEventListener('mousemove', on, { once: true })", 'on'],
  ['HU-16 the warning keeps its sentence over a fight', 'src/shell/windows/hunt-facts.js', "const GIVES = ['is-snug', 'is-bare'];", "const GIVES = ['is-snug'];"],
  ['HU-16 the reading over the Depth bar keeps two lines', 'src/styles/hunts-iron.css', '.is-iron.is-fight .hd-trip >', '.is-iron.is-fought .hd-trip >'],
  ['HU-17 the Blessings stand left beside three centered facts', 'src/styles/hunts-iron.css', 'text-align: inherit; cursor: pointer; }', 'text-align: left; cursor: pointer; }'],
  ['HU-17 the picture stays over a Depth bar out of view', 'src/styles/hunts-iron.css', '.is-snug :is(.hd-scene, .hd-intro)', '.is-snug .hd-intro'],
  ['HU-17 the warning keeps two lines with both rows open', 'src/styles/hunts-iron.css', '.is-iron.is-low .hf-threat:not([hidden]) { display: flex;', '.is-iron.is-low .hf-threat:not([hidden]) { display: block;'],
  ['HU-16 a hero\'s name is cut with both rows open', 'src/styles/hunts-iron.css', '.is-iron.is-low .hi-seat-name { margin: 0; font-family: var(--f-ui); }', '.is-iron.is-low .hi-seat-name { margin: 0; width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }'],
  ['HU-16 the longest name is cut beside the scrollbar', 'src/styles/hunts-iron.css', '.is-iron .hw-hunt-list .hw-hunt-name { margin-right: calc(-2 * var(--m-ap)); }', '.is-iron .hw-hunt-list .hw-hunt-name { margin-right: calc(2 * var(--m-ap)); overflow: hidden; white-space: nowrap; }'],
  ['HU-15 a Start pressed while the Risk is saved is lost', 'src/shell/windows/hunts.js', 'sc.saving.enter = hunt;', ''],
  ['HU-15 a second Depth Limit pressed while the first is saved is lost', 'src/shell/windows/company-pane.js', '{ sc.saving.limit = to; repaint(); return; }', '{ repaint(); return; }'],
  ['HU-15 a Start goes though the Risk was refused', 'src/shell/windows/company-pane.js', 'if (r && r.ok && held.enter)', 'if (held.enter)'],
  ['HU-25 the member\'s own Depth Limit is lit', 'src/shell/windows/company-pane.js', '(live && Number.isInteger(live.limit) ? live.limit : null)', '(live && Number.isInteger(live.limit) ? live.limit : d.limit)'],
  ['HU-25 the leader\'s Depth Limit goes unsaid', 'src/shell/windows/company-pane.js', "limitWord(live) ? t('hunts.limit_leader', { limit: limitWord(live) }) : ", ''],
  ['HU-25 a friend\'s hunt on Bold is joined unasked', 'src/shell/go-ask.js', "bold ? t('hunts.join_bold') : ''", "''"],
  ['HU-25 the page keeps the member\'s own Risk', 'src/shell/go-ask.js', '  if (p && p.huntRisk && p.hunt === hunt) return { risk: p.huntRisk };\n', ''],
  ['HU-25 the warning says no death can come', 'src/shell/windows/hunt-facts.js', "prop(death, 'hidden', !!v.unsaid);", ''],
  ['HU-14 a picture that comes late is never painted', 'src/shell/windows/depth-guide.js', 'if (cv.isConnected) paint();', ''],
  ['HU-14 a low window keeps its pictures and the map loses its room', 'src/shell/windows/hunt-iron-page.js', "cls(root, 'is-low', ", "cls(root, 'is-lo', "],
  ['HU-14 the short window keeps no room for the page', 'src/styles/hunts-iron.css', '.is-iron .hw-hd-page { padding: calc(4 * var(--m-ap)) calc(3 * var(--m-ap)) 0 var(--m-ap); margin-top: calc(-4 * var(--m-ap)); }', '.is-iron .hw-hd-page { padding: calc(20 * var(--m-ap)) calc(3 * var(--m-ap)) 0 var(--m-ap); }'],
  ['HU-40 a picked ground stays behind the frame', 'src/shell/windows/hunt-map.js', '(st.s > 1 || cut())', 'st.s > 1'],
  ['HU-14 two names may stand end to end', 'src/shell/windows/hunt-map.js', 'const APART = 12;', 'const APART = 0;'],
  ['HU-14 the guide\'s picture is wider than its page', 'src/shell/windows/depth-guide.js', "if (cut) cv.style.width = o.w + 'px';", ''],
  ['HU-14 the chart keeps its height over a fight', 'src/shell/windows/depth-guide.js', 'Math.min(40, low)', '240'],
  ['HU-14 a long page of the guide is cut wherever it ends', 'src/shell/windows/depth-guide.js', "if (end) leaf.style.maxHeight = Math.ceil(end) + 'px';", ''],
  ['HU-12 the ask says no reason', 'src/shell/go-ask.js', "words: [gap, told", "words: ['', told"],
  ['HU-12 the ask says the warning again', 'src/shell/windows/hunts.js', 'own: IRON.body && uiIron(ctx.doc) ? sends.length : 0', 'own: 0'],
  ['HU-13 what Bold costs moves the plates', 'src/styles/hunts-iron.css', '.is-iron .hf-risks { display: grid;', '.is-iron .hf-pen:not([hidden]) ~ .hf-risks { margin-bottom: calc(20 * var(--m-ap)); } :root[data-ui="iron"] .is-iron .hf-risks { display: grid;'],
  ['HU-13 the page is cut wherever it ends', 'src/shell/windows/hunt-facts.js', 'if (end > lim * FULL) page.style.maxHeight', 'if (false) page.style.maxHeight'],
  ['HU-29 the scroll bar is lost in the page', 'src/styles/iron.css', ':root[data-ui="iron"] ::-webkit-scrollbar-thumb { min-height: 28px; min-width: 28px; border: 1px solid var(--k-void); background: var(--k-bronze);', ':root[data-ui="iron"] ::-webkit-scrollbar-thumb { min-height: 28px; min-width: 28px; border: 1px solid var(--k-void); background: var(--k-groove);'],
  ['HU-29 a window draws its own bar', 'src/styles/hunts-iron.css', '.is-iron .hw-hd-page { overflow-x: hidden;', '.is-iron .hw-hd-page { scrollbar-width: thin; overflow-x: hidden;'],
  ['HU-32 the presses stand beside the words', 'src/styles/hunts-iron.css', '.hp-need { display: flex; flex-wrap: wrap;', '.hp-need { display: flex;'],
  ['HU-33 a cell answers no press', 'src/shell/windows/hunt-ready.js', "'prep-cell': (ctx, o) => { if (o.ev.type === 'click')", "'prep-cell': (ctx, o) => { if (false)"],
  ['HU-34 a card answers no press', 'src/shell/windows/hunt-strip.js', 'class="hi-seat ik-panel" data-hs-act="seat"', 'class="hi-seat ik-panel"'],
  ['HU-34 the leader can remove itself', 'src/shell/windows/hunt-iron-acts.js', '&& at.me !== p.me &&', '&&'],
  ['HU-35 the press serves the first hero alone', 'src/shell/windows/hunt-ready.js', "if (!r || !r.ok) return r || { ok: false, error: 'network' };", "return r || { ok: false, error: 'network' };"],
  ['HU-36 the bar takes a press again', 'src/shell/windows/hunts-depth.js', 'tip: (d) => depthTip(f, d, tipLine(previewWords(f))) };', 'pick: () => {}, tip: (d) => depthTip(f, d, tipLine(previewWords(f))) };'],
  ['HU-36 the line under it says the Starting Depth again', 'src/shell/windows/hunts-depth.js', "at !== at0 ? aside : ''", 'aside'],
  ['HU-33 the food opens the tab last used', 'src/shell/windows/hunt-iron-prep.js', "openSlot(to, Number(at), k === 'shot' ? 'spells' : 'food');", "openSlot(to, 19, 'spells');"],
  ['HU-31 the party\'s two lines are not on the page', 'src/shell/windows/hunt-after-pane.js', 'const p = v.road ? partyMembershipOf(ctx.character) : null,', 'const p = null,'],
  ['HU-13 the arrow never shows', 'src/styles/hunts-iron.css', '.is-iron .is-more .hf-more { display: grid;', '.is-iron .is-more .hf-more { display: none;'],
  ['HU-3 Bold keeps its costs to itself', 'src/shell/windows/hunt-facts.js', "patchPenalty(det, pen, all.risk === 'bold');", 'patchPenalty(det, pen, false);'],
  ['HU-26 past 35 a press moves one Depth', 'src/shell/windows/depth-limit.js', 'past(WARNED) ? FIVES : 1', '1'],
  ['HU-26 the presses before the first is sent are lost', 'src/shell/windows/company-pane.js', '{ sc.saving.limit = to; repaint(); return; }', 'return;'],
  ['HU-26 every plate past Depth 25 says the same', 'src/shell/windows/depth-limit.js', "n > WARNED ? 'depth.higher_risk' : 'depth.death_possible'", "'depth.death_possible'"],
  ['HU-26 the ground\'s danger is not named', 'src/shell/windows/hunts-depth.js', "prop(row, 'hidden', !says);", "prop(row, 'hidden', true);"],
  ['HU-26 the danger starts at the wrong Depth', 'src/shell/windows/danger-words.js', 'n: from + 1 }) : ', 'n: from }) : '],
  ['HU-26 the danger stands on Steady', 'src/shell/windows/hunts-depth.js', "risk === 'bold' || earlyOf(hunt) ? hunt : ''", 'hunt'],
  ['pure: HU-26 a ground with no danger has one', 'src/shell/windows/danger-words.js', "from + 1 }) : '';", "from + 1 }) : 'Danger';"],
  ['HU-26 the bar stops at Depth 20', 'src/shell/windows/depth-bits.js', '  return { of, limit, levels,', '  return { of: DEPTHS, limit, levels,'],
  ['HU-3 a party that hunts is told what Depth is again', 'src/shell/windows/hunts-depth.js', "'hidden', !fresh)", "'hidden', visited)"],
  ['HU-3 every Risk shows what a death takes', 'src/shell/windows/hunt-facts.js', "patchPenalty(det, pen, all.risk === 'bold');", 'patchPenalty(det, pen, true);'],
  ['HU-4 a ground with no record shows the record\'s place', 'src/shell/windows/hunts-depth.js', "prop(box.querySelector('.hd-perf-none'), 'hidden', any);", "prop(box.querySelector('.hd-perf-none'), 'hidden', true);"],
  ['HU-19 the Risk\'s answer runs down over the plates and the press', 'src/styles/hunts-iron.css', 'bottom: auto; border: 0; box-shadow: none; ', ''],
  ['HU-18 the comparison\'s press is asked about the Levels again', 'src/shell/go-ask.js', '  if (o.compared || !rangeWords(r, level)) return null;', '  if (!rangeWords(r, level)) return null;'],
  ['HU-18 a party moving to another ground reads as coming home', 'src/shell/windows/hunts.js', "moving ? t('hunts.on_way', { ground: huntName(hunt) })", "moving ? t('hunts.moving')"],
  ['HU-18 the rest of a double-click moves the party', 'src/shell/windows/hunt-compare.js', '!(ev && ev.detail === 1)', 'false'],
  ['HU-18 a friend under the ground is asked about on the foot alone', 'src/shell/windows/hunt-compare.js', "  return !el.closest('.hc') &&", "  if (el.closest('.hc')) sc.versus = null;\n  return !el.closest('.hc') &&"],
  ['HU-5 the first press moves the hunt', 'src/shell/windows/hunts.js', 'if (moving && uiIron(ctx.doc) && IRON.body.heldBack(', 'if (false && IRON.body.heldBack('],
  ['HU-5 the comparison\'s presses scroll away', 'src/styles/hunts-iron.css', '.hc-do { position: sticky; bottom: calc(-4 * var(--m-ap));', '.hc-do { position: relative; top: 900px;'],
  ['HU-9 a Depth Limit\'s tooltip says only what it costs', 'src/shell/windows/hunt-facts.js', " : '') + rare\n", " : '')\n"],
  ['HU-9 a tooltip keeps the page its element was built in', 'src/shell/windows/depth-bits.js', 'const on = () => { const h = html(); if (h) showHtml(el.ownerDocument,', 'const doc = el.ownerDocument, on = () => { const h = html(); if (h) showHtml(doc,'],
  ['HU-20 a hunt that ends at once is not asked about', 'src/shell/go-ask.js', "saidFirst(ask, dry, 'dry', hunt);", "saidFirst(ask, '', 'dry', hunt);"],
  ['HU-23 a loadout has the server\'s name in Preparation', 'src/shell/windows/hunt-ready-hero.js', 'text(o, loadoutName(p.name) +', 'text(o, p.name +'],
  ['HU-22 the pieces a Start puts on go unsaid', 'src/session/carry-on-intents.js', "account._emit('dressed', worn);", ''],
  ['pure: HU-22 one piece is counted, not named', 'src/shell/party-end-lines.js', 'count < 3 ?', 'count < 0 ?'],
  ['pure: HU-22 the farm takes the player to another hero', 'src/shell/alert-goes.js', "  if (a.action === 'farm') return !!cs;\n", ''],
  ['pure: HU-22 a mate\'s Seal takes the player to another hero', 'src/shell/alert-goes.js', " || a.action === 'seal')", ')'],
  ['pure: HU-22 a hero with nothing new is named too', 'src/shell/party-end-lines.js', '.filter((h) => h.wore.length && account.character(h.slot));', '.filter((h) => account.character(h.slot));'],
  ['HU-24 the line has no press', 'src/shell/windows/hunt-ready-hero.js', 'bar: l.bar, moves: l.moves, slot', 'bar: l.bar, slot'],
  ['HU-24 the press puts nothing on the bar', 'src/shell/windows/hunts.js', ': addWeaponMoves(to))', ': Promise.resolve({ ok: true }))'],
  ['HU-20 the food that is out is not named', 'src/shell/windows/hunt-iron-prep.js', "COLS.filter(([k]) => UNIT[k] && cells[k]", "COLS.filter(([k]) => false && cells[k]"],
  ['HU-41 the list holds one region', 'src/shell/windows/hunts-iron.js', 'ledgerLines(list, low, rec), {', 'ledgerLines(inRegion(list, regionOf(sc.pick)), low, rec), {'],
  ['HU-41 a tag breaks in the middle', 'src/styles/hunts-iron.css', '.hw-hunt-tag > * { display: inline-block; white-space: nowrap; }', '.hw-hunt-tag > * { }'],
  ['HU-41 two tags run past the card\'s edge', 'src/styles/hunts-iron.css', '.hw-hunt-tag > * { display: inline-block; white-space: nowrap; }', '.hw-hunt-tag > * { white-space: nowrap; }'],
  ['HU-41 a look at another region changes the ground picked', 'src/shell/windows/hunts.js', 'if (best && !(map && map.getClientRects().length))', 'if (best)'],
  ['HU-41 a region\'s tab leaves the list where it stood', 'src/shell/windows/hunts.js', 'if (best) showLine(body, best, true);', ''],
  ['HU-41 the recommended ground opens at the list\'s edge', 'src/shell/windows/hunts.js', 'showLine(root, sc.pick, iron)', 'showLine(root, sc.pick, false)'],
  ['HU-45 a leaning ground says nothing of it', 'src/shell/windows/ground-pays.js', '  li.append(icon);', ''],
  ['HU-21 a friend\'s card says Stamina and no number', 'src/shell/windows/hunt-strip.js', "prop(st, 'hidden', !known && !busy);", ''],
  ['HU-11 a food says its flat number, not the ground\'s', 'src/shell/windows/hunt-iron-prep.js', 'return n > 0 && lv ? restoresOn(', 'return false ? restoresOn('],
  ['HU-11 a food says nothing of what it restores', 'src/shell/windows/hunt-iron-prep.js', "n > 0 && UNIT[kind] ?", 'false ?'],
  ['pure: HU-6 a Seal is as likely at every Depth', 'src/shell/loot-odds.js', 'depthRarePm(hunt, s) / 1000 * wholePullPay(g, s, heroes(n))', '1'],
  ['pure: HU-6 the top rank is drawn on top of the others', 'src/shell/loot-odds.js', 'pct: 100 - topPct }', 'pct: 100 }'],
  ['pure: HU-6 a party that can use nothing of a drop still has its chance', 'src/shell/loot-odds.js', '{ depthPm: 1000 * scale }) * share;', '{ depthPm: 1000 * scale });'],
  ['pure: HU-7 a hero at the ground\'s Level is warned', 'src/shell/ground-danger.js', '  if (gap <= 0) return null;', '  if (gap < 0) return null;'],
  ['pure: HU-7 the warning reads the highest hero', 'src/shell/ground-danger.js', 'r.band[0] - Math.min(', 'r.band[0] - Math.max('],
  ['HU-10 a creature nobody has killed reads as killed', 'src/shell/windows/hunt-iron-page.js', 'some((k) => k[m.id] > 0)', 'some((k) => k)'],
  ['HU-10 a kill the party shared counts once a hero', 'src/shell/windows/hunt-iron-page.js', '((log && log.kills[cs.slot]) || {})[m.id] || 0', 'Object.values((log && log.kills) || {}).reduce((n, k) => n + (k[m.id] || 0), 0)'],
  ['HU-10 a Fine piece is not its base obtained', 'src/session/hunt-records.js', '.map(baseOfCut)', ''],
  ['HU-23 the world boss stands on one tab alone', 'src/shell/windows/hunts-iron.js', "</p>' + v.event", "</p>'"],
  ['HU-23 his two presses take a row each', 'src/styles/hunts-iron.css', '.hw-boss-go { order: 1; grid-column: 1 / -1; display: flex;', '.hw-boss-go { order: 1; grid-column: 1 / -1; display: grid;'],
  ['HU-23 the weekend stands under the depths and the records', 'src/shell/windows/hunt-iron-page.js', "'<div class=\"hw-hd-events\"></div>' + threatHtml() + '<p class=\"hw-hunt-warn\"></p>' + depthSectionHtml() + perfHtml()", "threatHtml() + '<p class=\"hw-hunt-warn\"></p>' + depthSectionHtml() + perfHtml() + '<div class=\"hw-hd-events\"></div>'"],
  ['HU-23 the Loot tab prints any day\'s chances', 'src/shell/windows/hunt-loot.js', 'findsOn(ctx.character)[hunt] || 1', '1'],
  ['HU-10 no answer reads as nothing obtained', 'src/shell/windows/hunt-loot.js', ': v.log ? t(', ": true ? ((v.log = v.log || { items: new Set() }), 0) || t("],
  ['HU-10 the supply cost is the profit', 'src/session/hunt-sections.js', 'supplyH: int(b.supply_h)', 'supplyH: int(b.balance_h)'],
  ['HU-46 the grounds stand one to a line on a wide screen', 'src/styles/hunts-iron.css', '.hw-hunt-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));', '.hw-hunt-list { display: grid; grid-template-columns: minmax(0, 1fr);'],
  ['HU-46 the window keeps its old width at 1920', 'src/shell/iron-sizes.js', 'row.roomWidth && worldWidth >= IRON_ROOM_FROM ? row.roomWidth : 0', '0'],
  ['HU-8 the new window is drawn for everyone', 'src/shell/windows/hunts.js', "  if (ctx && uiIron(ctx.doc)) return '<div class=\"hw-hunts is-iron\"></div>';", "  if (ctx) return '<div class=\"hw-hunts is-iron\"></div>';"],
];

async function main() {
  const g = { guard: 'tests/hunts-iron.mjs', green: 'the window fits at three sizes with its Risk and press in view; the map\'s names stand apart; Bold\'s costs on every tab; records, never estimates; a comparison before a hunt ends; the live window untouched',
    pure, checks, mutants: MUTANTS, companion: {}, judges: { 'pure:': planted } };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
