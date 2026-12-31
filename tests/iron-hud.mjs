#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-hud.mjs — THE HUNTING HUD BEHIND ?ui=iron (owner 2026-12-21): the rules its widgets draw by.
//
//   node tests/iron-hud.mjs             the guard
//   node tests/iron-hud.mjs --selftest  each check goes red on a planted defect
//
//   IH-1  the medallion: the hearth's five stages begin where the design says; health lies left, mana right, both from the bottom, and
//         experience runs clockwise from the top
//   IH-2  Show Loot: four picks in a ring, each showing what its name says; a value this build does not know shows everything
//   IH-37 what falls lies under whoever stands on it; only a Rare or a Seal is drawn over them
//   IH-3  the loot feed: a stack found again moves to the foot, and another hunt's items leave
//   IH-4  the dock: its windows in the drawn order, a window with no drawn icon last and never dropped, the groups kept
//   IH-5  a length of time is written as the language brief writes it (2h 35m), in every language's shape
//   IH-6  the sheet: every rule is scoped to the switch, and every picture it draws is in the repository and in the publish set
//   IH-8  switch off, the Hunt Analyzer is today's: each section under its own tab (2026-12-22: the shared builder took the list's index as the
//         tab, so every section was hidden for players)
//   IH-9  the talent card rings the Talents socket in a dock that has one, and Character's icon only in a row without it (play-through
//         2026-12-22 P1: the shell's ring sat on Character while the row ringed Talents)
//   IH-10 an open pop-up of the bar stands over the panels beside it (play-through 2026-12-22 P1: Advanced Combat Settings under the Analyzer)
//         and over Chat, whose window lies over the whole HUD (2026-12-24: Target opened under it, two of its choices out of reach)
//   IH-11 a panel the HUD sends to wait under a window (is-under-dock) is hidden whole: the sheet's "pieces stay visible" rule never beats it
//         (play-through 2026-12-22 P2: the Analyzer under the Inventory or the Hunt Report still drew, half its title over their edge)
//   IH-12 the hunt's coach card keeps its column beside a bar that clips it, narrowed (final play-through 2026-12-22 s14: at 1366 the controls
//         sent it across the field)
//   IH-13 the bar's groups (owner 2026-12-22, version A): an ability by its lane, food, drink and ammunition never in an ability slot, every
//         one of the twenty slots shown once, a drop only inside its own group
//   IH-14 a slot's state: a lock beats a cooldown, a cooldown beats a wait, a switched-off slot says so, a lock names the skill it needs
//   IH-15 a supply shows the rule the engine uses next, and is low at ten or fewer: amber with a backup, red without
//   IH-16 the use lines stand where the food, the drink and the fall back really happen, on the channel they belong to
//   IH-17 a percent's press goes to the next five, never past 5 or 95
//   IH-18 Add Supply offers every food carried or sold that has no rule, each with what it restores and its count or price, carried first; half of
//         it lands at once and the rest over six seconds (owner 2026-12-22: "no idea how much any of this heals for")
//   IH-35 a rule for ammunition the Shop sells has its tooltip: three quarters of the crafted shot's numbers and the Shop's price (Sentry 2026-12-23)
//   IH-19 the last slot (Ammo or Whetstone, by the weapon) offers only what the weapon uses, never food (owner 2026-12-22: "clicked equipment, and it took me to fish")
//   IH-20 the Supplies window's presses change a copy of the bar, never the bar
//   IH-21 the target frame follows the hero's plain blows, never a skill or a follow-up, and a creature that fell stays an empty bar for a moment
//         (hunting review 2026-12-22 H01, H29: a plain blow carries the ability 'basic', so the frame was missing for a whole first hunt)
//   IH-22 the combat feed shows this hunt's lines only, the newest first (H05: a new hunt opened on the last one's blows)
//   IH-23 a task's count in the list is the server's plus the kills since, on the ground hunted only, never finished before the server says so (H06)
//   IH-24 the item tip under the switch: a piece's numbers with no story, slot line or old word under them (H08), today's with the switch off
//   IH-25 the Party keeps no empty row over Leave Party while the hunt bar's Leave Hunt takes every own hero (hunting review H67)
//   IH-26 a hunt's tip stands whole down the first column with the room, clear of what is in it, or nowhere (hunting review H68)
//   IH-27 on a climb a target reads the floor's or the room's Level, as the engine fights it, whatever its own row says (town review 2026-12-23 T97: a
//         Shrouded Pauper with 11 Health read Level 166 in Room 6); with the floor not known yet it says none
//   IH-28 a hero hunting alone wears no crown and no Targeted; a party's leader and its targeted hero do (town review 2026-12-23)
//   IH-29 a creature's Bleed is the stacks the server's events say, for that creature: up to five, gone as it ends or falls, none carried into the next hunt (owner 2026-12-23)
//   IH-30 the frame over a fight reads the Level the creature's page reads, on every open ground and in every Call Out, and so does the Bestiary's
//         list (new-player review 2026-12-23: the Rat King read Level 25 in a fight and Level 10 on Hunts)
//   IH-31 a hero whose weapon shoots and has nothing it can fire wears the red ! on its ammo slot, in this look and today's; ammo that fires never does, a
//         crossbow's arrows among it, nor a melee hero's empty slot, nor a bag not read yet (owner 2026-12-23)
//   IH-32 in a room whose supplies are free (Mossback's, coordinator 2026-12-23) a socket, a cost line and the low-supply notice ask nothing: the shop's food
//         is 0 gp with the store on whatever the hero saved, its own ten are not low; on any other ground, and once the hunt is over, the shop's price stands
//   IH-33 the effects beside the Level (owner 2026-12-23): good left, bad right; a worn Signature keeps its place next to the Level at work, waiting and ready;
//         an effect names what it does, its item, ability or creature, and the hero that cast it; a shield shows what is left of it; on until turned off (owner 2026-12-25);
//         its switch is a row of Combat Rules, More, and nothing of it stands on the bar (owner 2026-12-24: "it really ruins the action bar look entirely")
//   IH-36 the Ammo window offers every better shot the hero can use, wherever it stands: carried, in Storage, the Shop's by the shot, and the best nobody
//         has; the one pressed takes the place of the bar's own pick, and a slot with a condition stays (Tyler 2026-12-24)
//   IH-34 an ability's rows say all it does: its number against the basic attack, and what a weapon's own ability adds to it (2026-12-23)
//   IH-37 a supply reads as all the hero can use, Storage counted, and what of it is in Storage (Aaron, 2026-12-28, took it out by hand before every hunt; Tyler, 2026-12-30:
//         an empty bag over a full Storage was outlined in red): low and out only when the bag, Storage and the Shop's rule are; that hunts use it by themselves, never
//         of one no slot names; in a hunt only a supply it set out with counts Storage's (1176)
//   IH-7  the HUD's own words exist in all three languages, with the same {tokens}
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | Iron HUD - the Hunting HUD behind its switch draws by its rules
// ci-run: node tests/iron-hud.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-hud.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEARTH_STAGES, hearthStage, channelAt } from '../src/shell/widgets/iron-medal.js';
import { layUnder } from '../src/world/render/drop-paint.js';
import { groundLootOf, nextGroundLoot, showsOnGround } from '../src/hunt-view/ground-loot.js';
import { isRareItem } from '../src/core/rare-items.js';
import { GROUND_LOOT } from '../src/session/residue.js';
import { ITEMS } from '../src/data/items.js';
import { shotOf, equipTipHtml } from '../src/shell/widgets/iron-equip.js';
import { BASIC_SUPPLIES } from '../src/data/supply-basics.js';
import { lootOrder, withGold, feedLines, groundTip } from '../src/shell/widgets/iron-feed.js';
import { LOOT_FALL } from '../src/data/hunt-vfx.js';
import { targetOf, heldView, shownTarget } from '../src/shell/widgets/iron-target.js';
import { bleedOn } from '../src/shell/widgets/iron-bleed.js';
import { levelWords } from '../src/shell/widgets/iron-boss.js';
import { seatSeen } from '../src/shell/widgets/party-panel.js';
import { MONSTERS, monsterLevelOf, shownLevelOf } from '../src/data/monsters.js';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { BOSS_CALLS } from '../src/data/boss-calls.js';
import { residentsOf } from '../src/shell/hunt-ground-facts.js';
import { bestiaryIndex } from '../src/shell/windows/monster-index.js';
import { TOWER_RULES } from '../src/data/tower.js';
import { taskKills } from '../src/shell/hud-predict.js';
import { tipHtml } from '../src/shell/windows/item-tip.js';
import { t } from '../src/render/player-text.js';
import { bankOf, carriedOf, usableOf } from '../src/session/item-sections.js';
import { DOCK_ICONS, dockPlan } from '../src/shell/iron-dock.js';
import { renderAnalyzer } from '../src/shell/widgets/analyzer.js';
import { shortTime, lengthWords, timeLeft } from '../src/render/format.js';
import { HUD_TEXT as enHud } from '../src/data/text/hud.js';
import { IRONHUD_TEXT as enIron } from '../src/data/text/ironhud.js';
import { HUD as ptHud } from '../src/data/text/pt-BR/hud.js';
import { IRONHUD as ptIron } from '../src/data/text/pt-BR/ironhud.js';
import { HUD as plHud } from '../src/data/text/pl-PL/hud.js';
import { IRONHUD as plIron } from '../src/data/text/pl-PL/ironhud.js';
import { PUBLISH } from '../tools/build-site.mjs';
import { ringPlan } from '../src/shell/launcher-coach.js';
import { HUNT_TUTORIAL } from '../src/data/hunt-tutorial.js';
import { keepsRow } from '../src/shell/widgets/party-leave.js';
import { coachBeside, coachColumn, fullFeed } from '../src/shell/hud-room.js';
import { tipTop } from '../src/shell/iron-tip.js';
import { barGroups, groupCells, groupOffers, mayMove } from '../src/shell/bar-groups.js';
import { effectRows, landsWords, rowsHtml, slotState, loadoutName, filledNow } from '../src/shell/widgets/iron-slots.js';
import { ABILITIES, DISCIPLINE_IDS } from '../src/data/abilities.js';
import { castOf } from '../src/shell/cast-facts.js';
import { unmetOf } from '../src/shell/widgets/iron-waits.js';
import { noShot } from '../src/shell/ammo-plan.js';
import { wornRoleKey, roleForWeapon, shotArmOf } from '../src/data/hunt-roles.js';
import { supplyPlan, offersOf, splitOf, lastSlotOf, whereOf, usedInHunts } from '../src/shell/widgets/iron-supplies.js';
import { settingsOf } from '../src/session/hunt-sections.js';
import { settingsInHunt } from '../src/shell/bar-draft.js';
import { costLine } from '../src/shell/cast-facts.js';
import { lowItems } from '../src/shell/low-supply.js';
import { stepPct, withPress, withSupply } from '../src/shell/widgets/iron-draft.js';
import { pickShot } from '../src/shell/bar-assign.js';
import { fitsSlot, carriedFor, emptySocketTip, ammoOffers, takeOf, firingFor } from '../src/shell/widgets/iron-equip.js';
import { HUNT_ROLES } from '../src/data/hunt-roles.js';
import { useLines } from '../src/shell/widgets/iron-bar.js';
import { linePixels } from '../src/shell/widgets/iron-medal.js';
import { effectCells, tellEffect, effectTipHtml, flipEffects, effectsHtml } from '../src/shell/widgets/iron-effects.js';
import { ironBarHtml } from '../src/shell/widgets/iron-bar.js';
import { openEffects, noteEffects, effectsAt } from '../src/hunt-view/effect-ledger.js';
import { STATUSES, harmful } from '../src/data/statuses.js';
import { FOE_ATTACK_SPELLS } from '../src/data/foe-attacks.js';
import { ROWS as ROWS33 } from '../src/data/settings-iron.js';

/* the HUD's words: its rows of the shared table (ir_, ground_) and its own late table */
const words = (hud, iron) => ({ ...hud, ...Object.fromEntries(Object.entries(iron).map(([k, v]) => ['ir_' + k, v])) });
const en = words(enHud, enIron), pt = words(ptHud, ptIron), pl = words(plHud, plIron);

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SHEET = readFileSync(join(ROOT, 'src', 'styles', 'iron-hud.css'), 'utf8');
const ART = 'assets/ui/iron/hud/';

/** The selectors of `css` that are not scoped to the switch. Pure. */
export function unscoped(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...body.matchAll(/([^{};]+)\{[^{}]*\}/g)].map((m) => m[1].trim())
    .filter((s) => !/^:root\[data-ui="iron"\]/.test(s) && !/^(from|to|[\d.]+%)(\s*,\s*[\d.]+%)*$/.test(s));
}
const tokens = (s) => [...String(s && typeof s === 'object' ? s.other : s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();

/** The icon-row control `plan` (ringPlan's selectors) rings first in a row holding the sockets `ids` (the shapes ringPlan writes for the row). Pure. */
export function rungIn(plan, ids) {
  for (const q of plan) {
    const m = /^\.hs-launchers(?::not\(:has\(\[data-hs-open="([a-z-]+)"\]\)\))? \[data-hs-open="([a-z-]+)"\]$/.exec(q);
    if (m && !(m[1] && ids.includes(m[1])) && ids.includes(m[2])) return m[2];
  }
  return null;
}
const TALENT_CARD = HUNT_TUTORIAL.find((c) => c.anchor === 'talents');

/** The z-index the sheet gives the bar's widget while a pop-up is open (0 when none). Pure. */
export function popLift(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const m = [...body.matchAll(/([^{};]+)\{([^{}]*)\}/g)].find((r) => /\.hs-widget:has\(\.hi-pop\.is-open\)\s*$/.test(r[1].trim()));
  const z = m && /z-index:\s*(\d+)/.exec(m[2]);
  return z ? Number(z[1]) : 0;
}

/** The visibility the sheet's last rule gives a HUD piece inside a widget waiting under the dock ('' when no rule names that case). Pure. */
export function waitingPiece(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...body.matchAll(/([^{};]+)\{([^{}]*)\}/g)].filter((r) => /\.hs-widget\.is-under-dock\s+:is\(\.hi-bar,\s*\.hi-piece\)\s*$/.test(r[1].trim()));
  const v = rules.length ? /visibility:\s*(\w+)/.exec(rules[rules.length - 1][2]) : null;
  return v ? v[1] : '';
}

/* a bar as the server sends it: two of its own abilities each side of its supplies, and free slots */
const use = (id, below, more = {}) => ({ action: { type: 'consume', id }, conditions: [{ metric: id.includes('juice') ? 'self_mana_pct' : 'self_hp_pct', op: 'lt', value: below }], join: 'and', ...more });
const cast = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });
const BAR = [cast('challenge'), use('cooked_shrimp', 60), cast('power_strike'), use('salted_shrimp', 45), use('turnip_juice', 30), { empty: true }, { action: { type: 'attack_with_item', id: 'iron_arrows' }, conditions: [], join: 'and' }, { empty: true }];
const SET = { slots: BAR, store: [{ id: 'salted_shrimp', price: 3 }], supplySource: 'store', onEmpty: 'switch', role: 'melee' };

/* a hunt as the server sends it: the viewed hero is unit 1 */
const HUNT21 = { hunt_id: 'mill_cellar', session_id: 's1', ended: false, hero: { unit: 1 } };
/* the page as the switch draws it, for what reads the document itself */
function underIron(run) {
  const was = globalThis.document;
  globalThis.document = { documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null) } };
  try { return run(); } finally { if (was === undefined) delete globalThis.document; else globalThis.document = was; }
}

const SETTING33 = ROWS33['panel.effects'];
const REAL = { filledNow, usableOf, whereOf, usedInHunts, layUnder, ammoOffers, firingFor, pickShot, effectRows, landsWords, effectCells, tellEffect, effectTipHtml, noteEffects, flipEffects, effectsHtml, barHtml: () => ironBarHtml({ doc: null }, { prepDoor: '' }), emptySocketTip, noShot, settingsInHunt, costLine, lowItems, bestiaryIndex, bleedOn, lastSlotOf, levelWords, seatSeen, tipTop, withGold, keepsRow, groundTip, fullFeed, coachColumn, targetOf, heldView, shownTarget, feedLines, taskKills, lengthWords, timeLeft, tipHtml, offersOf, splitOf, withPress, withSupply, fitsSlot, carriedFor, barGroups, groupCells, groupOffers, rowsHtml, loadoutName, unmetOf, mayMove, slotState, supplyPlan, stepPct, useLines, linePixels, coachBeside, ringPlan, hearthStage, channelAt, groundLootOf, nextGroundLoot, showsOnGround, lootOrder, dockPlan, shortTime, sheet: SHEET, publish: PUBLISH, analyzer: () => renderAnalyzer({ doc: null }), words: { en, pt, pl } };

export function check(M) {
  const reds = [];
  const ok = (id, cond, why) => { if (!cond) reds.push(id + ' ' + why); };
  /* IH-1 */
  HEARTH_STAGES.forEach((from, i) => {
    ok('IH-1', M.hearthStage(from) === i, 'the hearth at ' + from + ' is stage ' + M.hearthStage(from) + ', not ' + i);
    if (i) ok('IH-1', M.hearthStage(from - 0.001) === i - 1, 'the hearth grows to stage ' + i + ' before ' + from);
  });
  const left = M.channelAt(20, 50), right = M.channelAt(79, 50), low = M.channelAt(35, 74), top = M.channelAt(35, 25), xp = M.channelAt(86, 49);
  ok('IH-1', left.ch === 'hp' && right.ch === 'mana', 'the left channel is ' + left.ch + ' and the right ' + right.ch);
  ok('IH-1', low.at < left.at && left.at < top.at, 'health does not fill from the bottom: ' + [low.at, left.at, top.at].map((n) => n.toFixed(2)));
  ok('IH-1', xp.ch === 'xp' && Math.abs(xp.at - 0.25) < 0.02, 'experience at three o\'clock reads ' + xp.ch + ' ' + xp.at.toFixed(2) + ', not a quarter');
  /* IH-2 */
  let mode = GROUND_LOOT[0];
  const seen = GROUND_LOOT.map(() => (mode = M.nextGroundLoot(mode)));
  ok('IH-2', new Set(seen).size === GROUND_LOOT.length && mode === GROUND_LOOT[0], 'the picks do not go round: ' + seen.join());
  ok('IH-2', M.groundLootOf({ record: { residue: {} } }) === 'all' && M.groundLootOf(null) === 'all', 'a character who never picked does not see all loot');
  const ids = Object.keys(ITEMS), rare = ids.find(isRareItem), cheap = ids.find((id) => !isRareItem(id) && ITEMS[id].v === 1), dear = ids.find((id) => !isRareItem(id) && ITEMS[id].v >= 40);
  const shows = (m, id) => M.showsOnGround(m, id, 40);
  ok('IH-2', !!rare && !!cheap && !!dear, 'the catalogue has no Rare, no 1 gp item or no dear one to try: ' + [rare, cheap, dear]);
  ok('IH-2', shows('all', cheap) && shows('all', rare), 'All hides a drop');
  ok('IH-2', shows('value', rare) && shows('value', dear) && !shows('value', cheap), 'Valuables shows ' + cheap + ' or hides ' + rare + ' or ' + dear);
  ok('IH-2', shows('all', LOOT_FALL.coins) && shows('value', LOOT_FALL.coins) && !shows('rare', LOOT_FALL.coins) && !shows('none', LOOT_FALL.coins), 'gold falls under the wrong picks: Valuables shows it, Rare Only and Hidden do not');
  const says = M.groundTip(40).split('\n');
  ok('IH-2', says.length === 1 + GROUND_LOOT.length && GROUND_LOOT.every((m, i) => says[i + 1].startsWith(en['ground_' + m] + ':')) && says.some((l) => l.includes('40 gp')), 'Show Loot does not say what each pick shows: ' + says.join(' | '));
  ok('IH-2', shows('rare', rare) && !shows('rare', dear), 'Rare Only shows ' + dear + ' or hides ' + rare);
  ok('IH-2', !shows('none', rare), 'None shows ' + rare);
  /* IH-37: what falls lies under whoever stands on it, a Rare over them (owner 2026-12-25: "gold piles drawn under the fighters") */
  {
    const log = [], ctx2 = (name) => ({ fillRect() {}, translate() {}, drawImage: (im) => log.push(name + ' draws ' + (im.pad ? 'pad' : 'picture')), set globalCompositeOperation(v) { if (v === 'destination-out') log.push(name + ' cuts'); } });
    let made = 0;
    const doc = { createElement: () => { const n = made++, g = ctx2('pad'); return { pad: true, n, width: 0, height: 0, getContext: () => g }; } };
    M.layUnder(ctx2('world'), [5, 6, 4, 4], (g) => g.drawImage({ width: 2, height: 2 }), (g, x, y) => log.push('stand ' + x + ',' + y), doc);
    ok('IH-37', log.join('; ') === 'pad draws picture; pad cuts; stand 5,6; world draws pad', 'a fallen item is laid as: ' + log.join('; '));
    const paint = readFileSync(join(ROOT, 'src/world/render/drop-paint.js'), 'utf8');
    ok('IH-37', /if \(!d\.rare\) \{\s+ctx\.globalAlpha = d\.alpha;\s+layUnder\(/.test(paint), 'only a Rare or a Seal may be drawn over the fighters');
  }
  /* IH-3 */
  const was = new Map(), L = (o) => Object.entries(o).map(([item, count]) => ({ item, count }));
  M.lootOrder(was, L({ a: 1, b: 1, c: 1 }));
  ok('IH-3', M.lootOrder(was, L({ a: 2, b: 1, c: 1 })).join() === 'b,c,a', 'a stack found again is not at the foot: ' + [...was.keys()]);
  ok('IH-3', M.lootOrder(was, L({ c: 1 })).join() === 'c', 'the last hunt\'s items stayed: ' + [...was.keys()]);
  /* a first kill pays gold and no item: the list says the gold, never "No Loot Yet" (hunting review H73) */
  const said3 = (n, gp) => M.withGold(Array.from({ length: n }, (_, i) => ({ item: 'i' + i, count: 1, value: 1 })), gp).map((l) => l.item || l.value + ' gp').join();
  ok('IH-3', [said3(0, 0), said3(0, 57), said3(2, 57), said3(9, 57), said3(9, null)].join(' | ') === ' | 57 gp | 57 gp,i0,i1 | 57 gp,i4,i5,i6,i7,i8 | i3,i4,i5,i6,i7,i8', 'the gold\'s line: ' + [said3(0, 0), said3(0, 57), said3(2, 57), said3(9, 57), said3(9, null)].join(' | '));
  /* IH-4 */
  const row = (id) => ({ row: { id } }), plan = [row('unheard'), row('hunts'), { group: 'town' }, row('inventory'), row('skills-trade'), { group: 'menu' }];
  const d = M.dockPlan(plan, { id: 'talents' });
  ok('IH-4', d.sockets.map((r) => r.id).join() === 'inventory,talents,hunts,skills-trade,unheard', 'the dock stands ' + d.sockets.map((r) => r.id));
  ok('IH-4', d.words.map((g) => g.group).join() === 'town,menu', 'the dock\'s groups are ' + d.words.map((g) => g.group));
  for (const f of Object.values(DOCK_ICONS)) ok('IH-4', existsSync(join(ROOT, ART, 'nav-' + f + '.png')), 'nav-' + f + '.png is missing');
  /* IH-5 */
  const H = 3600000, times = [[2 * H + 35 * 60000, '2h 35m'], [42 * 60000, '42m'], [3 * H, '3h']];
  for (const [ms, says] of times) ok('IH-5', M.shortTime(ms) === says, ms + ' ms reads "' + M.shortTime(ms) + '", not "' + says + '"');
  ok('IH-5', M.lengthWords(48200) === '48s' && M.lengthWords(15 * 60000) === '15m', 'a running length reads ' + M.lengthWords(48200));
  /* what is still to come never reads 0m (the hunting review 2026-12-23: "Next Level 0m"), and is rounded up */
  for (const [ms, says] of [[0, '1m'], [20000, '1m'], [61000, '2m'], [4 * H + 11.5 * 60000, '4h 12m'], [53 * H, '2d 5h'], [-1, '–']]) ok('IH-5', M.timeLeft(ms) === says, 'what is left at ' + ms + ' ms reads "' + M.timeLeft(ms) + '", not "' + says + '"');
  /* IH-6 */
  ok('IH-6', unscoped(M.sheet).length === 0, 'outside the switch: ' + unscoped(M.sheet).slice(0, 3).join(' | '));
  const drawn = [...M.sheet.matchAll(/url\(["']?([^"')]+)/g)].map((m) => m[1]).filter((u) => u.includes('/iron/hud/')).map((u) => u.split('/').pop().split('?')[0]);
  ok('IH-6', drawn.length > 10, 'the sheet draws only ' + drawn.length + ' of the HUD\'s pictures');
  const have = new Set(readdirSync(join(ROOT, ART)));
  for (const f of new Set(drawn)) ok('IH-6', have.has(f), f + ' is drawn and not in ' + ART);
  /* (iron.css gives every slot's ::before a socket plate; an Ultimate's gold frame takes that place, so it takes the plate off: 2026-12-28 it covered the picture) */
  const gold = /\.hb-slot\.is-ult::before\s*\{([^}]*)\}/.exec(M.sheet);
  ok('IH-6', !!gold && /border-image:\s*none/.test(gold[1]) && /act-gold\.png/.test(gold[1]), 'an Ultimate\'s gold frame keeps the socket plate, which covers its picture');
  ok('IH-6', M.publish.includes(ART + '*.png'), ART + '*.png is not published');
  /* IH-8 */
  const tabs = [...M.analyzer().matchAll(/class="ha-sec" data-sec="(\w+)" data-tab="(\w*)"/g)].map((m) => m[1] + ':' + m[2]);
  ok('IH-8', tabs.join() === 'totals:session,rates:session,supplies:session,loot:session,training:training,bySkill:training,byMonster:taken,takenEl:taken,byAbility:dealt,dealtEl:dealt', 'the switch-off Hunt Analyzer\'s sections stand ' + tabs);
  /* IH-9 */
  const shut = { open: () => false }, talentsOpen = { open: (id) => id === 'talents' };
  ok('IH-9', !!TALENT_CARD, 'no coach card points at the talents');
  if (TALENT_CARD) {
    const iron = ['inventory', 'character', 'talents', 'hunts'], off = ['inventory', 'character', 'hunts'];
    ok('IH-9', M.ringPlan(TALENT_CARD, shut).length && rungIn(M.ringPlan(TALENT_CARD, shut), iron) === 'talents', 'in the iron dock the talent card rings ' + rungIn(M.ringPlan(TALENT_CARD, shut), iron));
    ok('IH-9', rungIn(M.ringPlan(TALENT_CARD, shut), off) === 'character', 'switch off, the talent card rings ' + rungIn(M.ringPlan(TALENT_CARD, shut), off));
    ok('IH-9', rungIn(M.ringPlan(TALENT_CARD, talentsOpen), iron) === null, 'with Talents open the iron dock still rings ' + rungIn(M.ringPlan(TALENT_CARD, talentsOpen), iron));
  }
  /* IH-10 */
  ok('IH-10', popLift(M.sheet) > 0, 'the bar\'s widget does not rise while a pop-up is open');
  ok('IH-10', /> \.hs-hud:has\([^{]*\.hi-pop\.is-open[^{]*\) \{ z-index: 7; \}/.test(M.sheet), 'an open pop-up of the bar lies under Chat');
  /* IH-11 */
  ok('IH-11', waitingPiece(M.sheet) === 'hidden', 'a waiting widget\'s pieces are drawn (' + (waitingPiece(M.sheet) || 'no rule') + ')');
  /* IH-12 */
  const bar = (left) => ({ left, top: 555, width: 822, height: 196 });
  ok('IH-12', M.coachBeside(21, 260, [bar(272)], 12) === 239, 'at 1366 with the controls open the card beside the bar is ' + M.coachBeside(21, 260, [bar(272)], 12) + ' wide, not 239 in its column');
  /* IH-25 */
  ok('IH-25', !M.keepsRow(true, true, true, 4) && M.keepsRow(true, false, true, 2) && M.keepsRow(false, true, true, 4) && !M.keepsRow(true, false, false, 2) && !M.keepsRow(false, false, true, 1), 'a gap waits over Leave Party, or the live board lost its kept row');
  const few = M.fullFeed({ left: 14, top: 629, width: 177, height: 127 }), many = M.fullFeed({ left: 14, top: 500, width: 177, height: 256 });
  ok('IH-22', few.top === 540 && few.top + few.height === 756 && few.left === 14 && many.top === 500 && many.height === 256, 'an alert over a short loot list lies on its tabs once it is full: ' + JSON.stringify([few, many]));
  ok('IH-12', M.coachColumn(14, 260, [{ left: 14, width: 316 }], [bar(415)], 12) === 316, 'the card is not as wide as the Party above it: ' + M.coachColumn(14, 260, [{ left: 14, width: 316 }], [bar(415)], 12));
  ok('IH-12', M.coachColumn(14, 260, [{ left: 14, width: 316 }], [bar(335)], 12) === null && M.coachColumn(14, 260, [{ left: 14, width: 240 }], [], 12) === null, 'the card widens against the bar, or to less than its own width');
  ok('IH-12', M.coachBeside(21, 260, [], 12) === null && M.coachBeside(21, 260, [bar(200)], 12) === null, 'the card narrows with no bar in its column, or to a sliver');
  ok('IH-12', /\.is-coach-docked > \.hs-pointer:not\(\.is-min, \.is-offer\) \{ width: var\(--coach-cw/.test(M.sheet), 'the sheet does not draw the docked card at the width it was given');
  /* IH-26: the boxes of The Sewer at 1366x768 with four heroes, their details open, then shut with a notice under them */
  const box = (left, top, width, height) => ({ left, top, width, height }), feed = box(14, 565, 177, 191), stats = box(1080, 14, 272, 401), zoom = box(1175, 573, 40, 18);
  const at = (party, need, ...more) => [M.tipTop({ left: 14, width: party.width }, need, [party, feed, stats, zoom, ...more], 768, 12), M.tipTop({ left: 1080, width: 272 }, need, [party, feed, stats, zoom, ...more], 768, 12)].join();
  const spots = [at(box(14, 14, 260, 358), 130), at(box(14, 14, 316, 449), 130), at(box(14, 14, 316, 449), 160), at(box(14, 14, 260, 358), 130, box(24, 464, 355, 60))];
  ok('IH-26', spots.join(' ') === '384,427 ,427 , ,427', 'a tip stands under the Party, under the Analyzer or waits: ' + spots.join(' '));
  ok('IH-26', M.tipTop({ left: 14, width: 260 }, 100, [box(14, 14, 260, 0), box(300, 14, 200, 700)], 768, 12) === 12, 'a panel not drawn, or one beside the column, moves the tip');
  /* IH-13 */
  const g = M.barGroups(BAR, 'melee'), hg = M.barGroups([cast('green_sickness'), cast('greater_mend')], 'healer');
  ok('IH-13', g.groups[0].at.join() === '2' && g.groups[1].at.join() === '0', 'Power Strike and Challenge stand in ' + JSON.stringify(g.groups.map((x) => x.at)));
  ok('IH-13', g.supplies.food.join() === '1,3' && g.supplies.drink.join() === '4' && g.supplies.ammo.join() === '6', 'the supplies are ' + JSON.stringify(g.supplies));
  ok('IH-13', [...g.groups.flatMap((x) => x.at), ...Object.values(g.supplies).flat(), ...g.free].sort((a, b) => a - b).join() === BAR.map((_, i) => i).join(), 'a slot is lost or shown twice');
  ok('IH-13', g.rank.get(0) === 1 && g.rank.get(2) === 2, 'priority is not the abilities\' own order: ' + JSON.stringify([...g.rank]));
  ok('IH-13', hg.groups[0].at.join() === '1' && hg.groups[1].at.join() === '0', 'a Healer\'s left group is not Healing: ' + JSON.stringify(hg.groups));
  const lv = (n) => ({ melee: { level: n }, magic: { level: 1 } }), bare = [cast('crack_plate'), { empty: true }, { empty: true }], bg = M.barGroups(bare, 'melee');
  const at1 = M.groupOffers(bg.groups, bare, 'club', lv(1)), at25 = M.groupOffers(bg.groups, bare, 'club', lv(25));   // (Sweeping Blow opens at Level 1 since the Mill Cellar teaches it: Anvil Drop is the first lock)
  ok('IH-13', at1[0].add.join() === 'turning_cut,stagger' && at1[0].later.map((x) => x.id + x.skill + x.level).join() === 'anvil_dropmelee25,quake_linemelee35' && at1[1].add.join() === 'dig_in', 'a Level 1 club hero is offered ' + JSON.stringify(at1));
  ok('IH-13', at25[0].add.includes('anvil_drop') && !at25[0].later.some((x) => x.id === 'anvil_drop'), 'at Melee Level 25 Anvil Drop is still locked: ' + JSON.stringify(at25[0]));
  const cells = M.groupCells([0], 1, false, at1[0]), full = M.groupCells([0, 1, 2, 3, 4, 5, 6], null, true, at1[0]);
  ok('IH-13', cells.length === 5 && cells[1].plus && cells[1].slot === 1 && cells[2].plus && cells[2].slot === 1 && cells.slice(3).map((c) => c.empty && !c.plus && c.later && c.later.id).join() === 'anvil_drop,quake_line', 'the free cells are ' + JSON.stringify(cells));
  ok('IH-13', full.length === 10 && !full.some((c) => c.plus || c.later), 'with every slot in use the bar still offers one');
  const stops = (c) => (M.rowsHtml(c, 5, 'Offense').match(/tabindex="0"/g) || []).length;
  ok('IH-13', stops(M.groupCells([0], 1, false)) === 2 && stops(cells) === 5, 'the keyboard reaches ' + stops(M.groupCells([0], 1, false)) + ' cells with one ability and nothing to add');
  ok('IH-13', M.mayMove(g, 2, 0) && M.mayMove(g, 0, 2) && M.mayMove(g, 2, null) && !M.mayMove(g, 2, 1) && !M.mayMove(g, 1, 2), 'a drop does not cross the groups, or a supply takes part');
  ok('IH-13', g.next === 5 && M.barGroups([{ empty: true }, cast('challenge'), { empty: true }], 'melee').next === 2, 'a new ability does not go under every other: ' + g.next);
  /* IH-14 */
  const cool = { since: 2000, cdMs: 6000 }, s = (sl, why, c, conflict) => M.slotState(sl, why, c, conflict);
  const lock = s({}, { code: 'unlock', cap: { skill: 'Ranged', level: 5 } }, cool, null);
  ok('IH-14', lock.k === 'lock' && lock.req === 5 && lock.skill === 'Ranged', 'a locked ability reads ' + JSON.stringify(lock));
  ok('IH-14', s({ enabled: false }, null, cool, null).k === 'off', 'a switched-off slot reads ' + s({ enabled: false }, null, cool, null).k);
  ok('IH-14', s({}, null, { since: 100, cdMs: 6000 }, null).k === 'cast' && s({}, null, { since: 6000, cdMs: 6000 }, null).k === 'ready', 'a cast does not light its slot, or a finished cooldown stays');
  /* what holds a slot back: the condition that fails with its reading, none where one of an Or holds */
  const two = [{ metric: 'self_hp_pct', op: 'lt', value: 60 }, { metric: 'enemies_in_aoe', op: 'gte', value: 2 }], read = [{ held: false, now: 86 }, { held: true, now: 3 }];
  const un = M.unmetOf({ conditions: two, join: 'and' }, read);
  ok('IH-14', un.length === 1 && un[0].c === two[0] && un[0].now === 86, 'the unmet condition is ' + JSON.stringify(un));
  ok('IH-14', M.unmetOf({ conditions: two, join: 'or' }, read).length === 0 && M.unmetOf({ conditions: two, join: 'and' }, null).length === 0, 'a slot one of whose Or conditions holds still waits');
  const c2 = s({}, { code: 'mana' }, cool, null);
  ok('IH-14', c2.k === 'cool' && c2.left === 4000 && Math.abs(c2.share - 2 / 3) < 1e-9, 'a slot on cooldown reads ' + JSON.stringify(c2));
  ok('IH-14', s({}, { code: 'mana' }, null, null).k === 'mana' && s({}, { code: 'runes_out' }, null, null).k === 'miss' && s({}, { code: 'wait_until' }, null, null).k === 'wait', 'no mana, no runes and a condition are not told apart');
  /* IH-15 */
  const food = (n, set = SET) => M.supplyPlan('food', [1, 3], set, { count: () => n }), stop = { ...SET, supplySource: 'bag', onEmpty: 'stop' };
  ok('IH-15', food(40).next.id === 'cooked_shrimp' && !food(40).low, 'with 40 carried the food is ' + food(40).next.id + (food(40).low ? ', low' : ''));
  ok('IH-15', food(10).low && food(10).backed, 'ten left with shop food behind it is not low with a backup');
  ok('IH-15', food(10, stop).low && !food(10, stop).backed, 'ten left with nothing behind it reads as backed');
  ok('IH-15', (food(0).next || {}).id === 'salted_shrimp' && food(0).next.price === 3 && !food(0).low, 'an empty bag does not turn to the shop\'s food');
  ok('IH-15', food(0, stop).next === null, 'with nothing left and no shop the food is still ' + JSON.stringify(food(0, stop).next));
  /* report #76: a slot naming the Shop's drink spends the hero's own first, so it shows that one and its count (the Shop behind it) */
  const own76 = (n, slots = [use('salted_shrimp', 45)]) => M.supplyPlan('food', [0], { ...SET, slots }, { count: (_, id) => (id === 'cooked_shrimp' ? n : 0) });
  ok('IH-15', own76(40).next.id === 'cooked_shrimp' && own76(40).next.n === 40 && own76(40).next.price === null && own76(10).backed, 'a Shop slot with 40 of the hero\'s own reads ' + JSON.stringify(own76(40).next));
  ok('IH-15', (own76(0).next || {}).price === 3 && own76(40, [use('salted_shrimp', 45), use('cooked_shrimp', 60)]).next?.price === 3, 'a Shop slot with none of its own left, or with a slot of its own for them, is not the Shop\'s');
  const offSet = { ...SET, slots: BAR.map((x, i) => (i === 1 ? { ...x, enabled: false } : x)) };
  ok('IH-15', (food(40, offSet).next || {}).id === 'salted_shrimp', 'a rule switched off is still the one in use');
  /* the server's name for a loadout nobody has named is the window's word, a player's own name stands */
  ok('IH-15', M.loadoutName('Preset 2') === 'Loadout 2' && M.loadoutName('Preset for bosses') === 'Preset for bosses', 'an unnamed loadout reads ' + JSON.stringify(M.loadoutName('Preset 2')));
  /* IH-16 */
  const sup = (set, n) => ({ food: M.supplyPlan('food', [1, 3], set, { count: () => n }), drink: M.supplyPlan('drink', [4], set, { count: () => n }) });
  const steady = M.useLines(sup(SET, 40), 'steady', 'melee');
  ok('IH-16', steady.food === 60 && steady.drink === 30 && steady.fall === 25, 'on Steady the lines stand at ' + JSON.stringify(steady));
  ok('IH-16', M.useLines(sup(SET, 0), 'careful', 'melee').food === 45 && M.useLines(sup(SET, 40), 'careful', 'melee').fall === 45, 'food gone from the bag still draws its line, or Careful is not at 45');
  ok('IH-16', M.useLines(sup(SET, 40), null, 'melee').fall === null && M.useLines(sup(SET, 40), 'steady', 'tank').fall < 25, 'a fall back line in town, or a tank\'s at everyone\'s');
  for (const [isLeft, ch] of [[true, 'hp'], [false, 'mana']]) for (const at of [0.25, 0.6]) {
    const px = M.linePixels(at, isLeft, false).map((q) => channelAt(q.x, q.y)).filter((q) => q && q.ch !== 'xp');
    ok('IH-16', px.length > 4 && px.every((q) => q.ch === ch && Math.abs(q.at - at) < 0.05), 'the line at ' + at + ' of ' + ch + ' lies at ' + JSON.stringify(px.slice(0, 3)));
  }
  /* IH-17 */
  ok('IH-17', M.stepPct(60, 1) === 65 && M.stepPct(60, -1) === 55 && M.stepPct(62, 1) === 65 && M.stepPct(62, -1) === 60, '62% goes to ' + M.stepPct(62, -1) + ' and ' + M.stepPct(62, 1));
  ok('IH-17', M.stepPct(95, 1) === 95 && M.stepPct(5, -1) === 5, 'the percent leaves 5 to 95');
  /* IH-35: ammunition the Shop sells has no item row of its own (Sentry 2026-12-23: a hover over its rule threw and showed nothing) */
  const sold35 = BASIC_SUPPLIES.filter((b) => b.kind === 'ammo' && /_(arrows|bolts)$/.test(b.id));
  const tip35 = (id, ...a) => { try { return (M.equipTipHtml || equipTipHtml)({ character: null }, id, ...a); } catch (e) { return 'threw ' + e.message; } };
  const bad35 = sold35.filter((b) => { const s = shotOf(b.id), whole35 = shotOf(b.partner), tip = tip35(b.id, 0, '1 gp each'); return !s || s.str !== whole35.str * 0.75 || !tip.includes(b.n) || !tip.includes('+' + s.str) || !tip.includes('1 gp each'); });
  ok('IH-35', sold35.length > 5 && !bad35.length, 'the Shop\'s ammunition has no tooltip, or not its own numbers: ' + bad35.map((b) => b.id + ' ' + tip35(b.id, 0, '1 gp each').slice(0, 80)));
  ok('IH-35', tip35('iron_arrows', 40).includes('+3') && tip35('iron_arrows', 40).includes('40') && !tip35('no_such_shot', 1).startsWith('threw'), 'a carried arrow reads ' + tip35('iron_arrows', 40));
  /* IH-18 */
  const carried = [{ id: 'cooked_trout', qty: 9 }, { id: 'cooked_shark', qty: 2 }], shop = [{ id: 'salted_shrimp', amount: 72, price: 3 }, { id: 'salted_shark', amount: 396, price: 44 }, { id: 'thin_turnip_juice', amount: 72, price: 6 }];
  const off = M.offersOf('food', { ...SET, store: shop }, carried);
  ok('IH-18', off.map((o) => o.id).join() === 'cooked_trout,cooked_shark,salted_shark', 'Add Supply offers ' + off.map((o) => o.id));
  ok('IH-18', off.every((o) => o.amount > 0 && (o.price === null) === (o.n > 0)), 'an offer has no amount, or neither a price nor a count: ' + JSON.stringify(off));
  ok('IH-18', JSON.stringify(M.splitOf(97)) === '{"now":48,"rest":49}', '97 Health splits into ' + JSON.stringify(M.splitOf(97)));
  /* IH-19 */
  const bag19 = [{ id: 'iron_arrows', qty: 40 }, { id: 'steel_whetstone', qty: 5 }, { id: 'iron_whetstone', qty: 5 }, { id: 'cooked_shrimp', qty: 9 }, { id: 'chalked_fire_rune', qty: 9 }], at9 = { melee: { level: 9 }, ranged: { level: 9 } };
  const fit = (role) => M.carriedFor(role, bag19, null, at9).map((x) => x.id + (x.short ? '!' : '')).join();
  ok('IH-19', fit('tank') === 'iron_whetstone,steel_whetstone!' && fit('ranger') === 'iron_arrows' && fit('mage') === '', 'the Equipment slot offers a tank ' + fit('tank') + ', a ranger ' + fit('ranger') + ' and a mage ' + fit('mage'));
  ok('IH-19', M.carriedFor('tank', bag19, 'iron_whetstone', at9).every((x) => x.id !== 'iron_whetstone'), 'the worn whetstone is offered again');
  const hone = M.supplyPlan('ammo', [], { ...SET, slots: [], role: 'tank' }, { count: () => 0, worn: 'iron_whetstone', bag: bag19, skills: at9 }).next;
  ok('IH-19', !!hone && hone.id === 'iron_whetstone' && hone.n === 5, 'a worn whetstone does not stand in its socket: ' + JSON.stringify(hone));
  /* IH-36 */
  const rung = (id, price) => ({ id: 'plain_' + id, kind: 'ammo', partner: id, amount: 0, price });
  const offers = (o) => { const x = M.ammoOffers({ role: 'ranger', arm: 'crossbow', bag: [{ id: 'bronze_bolts', qty: 51 }], bank: [], worn: null, skills: { ranged: { level: 45 } }, hunting: false, onBar: new Set(), set: { supplySource: 'mine', onEmpty: 'switch', store: [rung('iron_bolts', 1), rung('steel_bolts', 1), rung('mithril_bolts', 2), rung('rune_bolts', 4)] }, ...o });
    return x.list.map((r) => r.from + ' ' + r.id + (r.short ? '!' : '')).join() + ' / ' + x.get.map((r) => r.id + (r.short ? '!' : '')).join(); };
  const shop36 = 'shop mithril_bolts,shop steel_bolts,bag bronze_bolts / mithril_bolts,rune_bolts!';
  ok('IH-36', offers({}) === shop36, 'Bronze Bolts alone carried at Ranged 45, the window offers ' + offers({}));
  ok('IH-36', offers({ bank: [{ id: 'steel_bolts', qty: 9 }, { id: 'rune_bolts', qty: 9 }] }) === 'storage steel_bolts,shop mithril_bolts,bag bronze_bolts,storage rune_bolts! / mithril_bolts,emberhead_bolts!', 'with bolts in Storage it offers ' + offers({ bank: [{ id: 'steel_bolts', qty: 9 }, { id: 'rune_bolts', qty: 9 }] }));
  ok('IH-36', offers({ onBar: new Set(['mithril_bolts']) }).startsWith('shop steel_bolts') && offers({ set: { supplySource: 'mine', onEmpty: 'stop', store: [rung('iron_bolts', 1)] } }).startsWith('bag '), 'the Shop offers one the bar has, or sells with its shots off');
  ok('IH-36', offers({ role: 'tank', arm: null, bag: [], skills: { melee: { level: 9 } } }) === ' / iron_whetstone,steel_whetstone!' && takeOf('steel_bolts', 9000) === 500 && takeOf('steel_bolts', 40) === 40 && takeOf('iron_whetstone', 9000) < 500, 'a tank is offered ' + offers({ role: 'tank', arm: null, bag: [], skills: { melee: { level: 9 } } }) + ', and a press takes ' + takeOf('steel_bolts', 9000));
  const slot36 = (id, conditions = [], enabled = true) => ({ action: { type: 'attack_with_item', id }, conditions, join: 'and', enabled }), when = [{ type: 'target_hp', op: '<', value: 30 }];
  const picked = (bar, id, add = false) => { const next = M.pickShot(bar, id, add); return next && next.map((w) => (w ? w.action.id : '-')).join(); };
  ok('IH-36', picked([null, slot36('iron_bolts'), slot36('steel_bolts')], 'steel_bolts') === '-,steel_bolts,iron_bolts' && picked([slot36('rune_bolts', when), slot36('iron_bolts', [], false), slot36('iron_bolts')], 'steel_bolts') === 'rune_bolts,iron_bolts,steel_bolts', 'the pressed one is not the first used: ' + picked([null, slot36('iron_bolts'), slot36('steel_bolts')], 'steel_bolts') + ' and ' + picked([slot36('rune_bolts', when), slot36('iron_bolts', [], false), slot36('iron_bolts')], 'steel_bolts'));
  ok('IH-36', picked([null, slot36('loaded')], 'steel_bolts') === '-,loaded' && picked([null, null], 'steel_bolts') === '-,-' && picked([null, null], 'steel_bolts', true) === 'steel_bolts,-' && picked([slot36('rune_bolts', when)], 'steel_bolts', true) === null, 'worn ammo needs no slot, and the Shop\'s needs one');
  /* a worn kind that ran out: the Shop's kind that flies for it stands first in the Ammo window (played through 2026-12-24), never while the worn one is carried or a rule names what flies */
  const flying = (qty, slots = []) => { const at = { count: () => 0, worn: 'steel_bolts', bag: qty ? [{ id: 'steel_bolts', qty }] : [], skills: { ranged: { level: 45 } } }, set = { ...SET, role: 'ranger', arm: 'crossbow', supplySource: 'mine', onEmpty: 'switch', store: [rung('steel_bolts', 1)], slots };
    const f = M.firingFor(M.supplyPlan('ammo', slots.map((_, i) => i), set, at), 'steel_bolts', qty); return f && f.id + ' ' + f.price; };
  ok('IH-36', flying(0) === 'plain_steel_bolts 1' && flying(9) === null && flying(0, [slot36('steel_bolts')]) === null, 'worn bolts that ran out show as fired ' + JSON.stringify([flying(0), flying(9), flying(0, [slot36('steel_bolts')])]));
  /* ...and is named by what the weapon spends (owner 2026-12-23: "Equipment" said nothing): every role in the game */
  const spent = Object.keys(HUNT_ROLES).map((r) => r + ' ' + M.lastSlotOf(r)).sort().join();
  ok('IH-19', spent === 'healer null,mage null,melee_dps whetstone,ranger ammo,skirmisher null,tank whetstone' && M.lastSlotOf(null) === null && M.lastSlotOf('toString') === null, 'the last slot is ' + spent);
  /* IH-31 */
  const bag31 = [{ id: 'bronze_arrows', qty: 9 }, { id: 'iron_arrows', qty: 9 }, { id: 'iron_bolts', qty: 9 }, { id: 'bronze_bolts', qty: 9 }, { id: 'copper_whetstone', qty: 9 }];
  const marks = (weapon, ammo, bag = bag31, lv = 9) => {
    const set = { ...SET, slots: [], store: [], role: roleForWeapon(wornRoleKey({ weapon }, ITEMS)), arm: shotArmOf(ITEMS[weapon]) }, o = { count: () => 0, worn: ammo, bag, skills: { melee: { level: lv }, ranged: { level: lv } } };
    return [M.supplyPlan('ammo', [], set, o).dry, M.noShot(set, ammo, bag, o.skills)].join();
  };
  const none31 = [['practice_bow', 'copper_whetstone'], ['practice_crossbow', 'copper_whetstone'], ['practice_bow', null], ['practice_crossbow', 'iron_bolts', [{ id: 'copper_whetstone', qty: 9 }]], ['practice_crossbow', 'iron_bolts', bag31, 1], ['practice_crossbow', 'bronze_arrows'], ['practice_crossbow', 'iron_arrows'], ['practice_bow', 'iron_bolts']].filter((a) => marks(...a) !== 'true,true');
  ok('IH-31', !none31.length, 'no ! on a weapon with nothing it can fire: ' + JSON.stringify(none31));
  const fires31 = [['practice_bow', 'bronze_arrows'], ['practice_bow', 'iron_arrows'], ['practice_crossbow', 'iron_bolts'], ['practice_crossbow', 'bronze_bolts'], ['bronze_sword', null], ['bronze_sword', 'copper_whetstone'], ['practice_bow', null, null]].filter((a) => marks(...a) !== 'false,false');
  ok('IH-31', !fires31.length, 'a ! where nothing is wrong: ' + JSON.stringify(fires31));
  /* ...and its tooltip names the hero's own weapon, never the other one */
  const arms31 = [['practice_bow', 'bow'], ['practice_crossbow', 'crossbow'], ['bronze_sword', null]].filter(([w, arm]) => M.supplyPlan('ammo', [], { ...SET, slots: [], store: [], role: roleForWeapon(wornRoleKey({ weapon: w }, ITEMS)), arm: shotArmOf(ITEMS[w]) }, { count: () => 0, worn: null, bag: bag31, skills: {} }).arm !== arm);
  const says31 = [['bow', 'Bow'], ['crossbow', 'Crossbow']].filter(([arm, word]) => !M.emptySocketTip('ammo', true, arm).includes('>' + word + '<'));
  ok('IH-31', !arms31.length && !says31.length, 'the empty slot\'s tooltip names the wrong weapon: ' + JSON.stringify([arms31, says31]));
  /* IH-20 */
  const wire = [use('cooked_shrimp', 60), cast('power_strike'), use('salted_shrimp', 45), null, null], ids20 = (b) => b && b.map((w) => (w ? w.action.id : '-')).join();
  ok('IH-20', ids20(M.withPress(wire, 'down', 0, [0, 2])) === 'salted_shrimp,power_strike,cooked_shrimp,-,-' && ids20(wire).startsWith('cooked_shrimp'), 'Use Later answers ' + ids20(M.withPress(wire, 'down', 0, [0, 2])) + ', or it changed the bar it was given');
  ok('IH-20', M.withPress(wire, 'more', 0, [0, 2])[0].conditions[0].value === 65 && wire[0].conditions[0].value === 60 && M.withPress(wire, 'toggle', 2, [0, 2])[2].enabled === false && M.withPress(wire, 'remove', 2, [0, 2])[2] === null, 'a press does not do what it says to the copy alone');
  ok('IH-20', ids20(M.withSupply(wire, 'salted_shark', [0, 2])) === 'cooked_shrimp,power_strike,salted_shrimp,salted_shark,-' && M.withSupply(wire.map((w) => w || cast('stagger')), 'salted_shark', [0, 2]) === null, 'a shop food is not put after the last rule, or a full bar takes it');
  /* (the gold button that kills fill says how many, only in a hunt) */
  const fills = (cds, hunt = HUNT21, id = 'harvest_supper') => String(M.filledNow({ read: (x) => (x === 'hunt' ? hunt : null), live: { peek: () => ({ st: { world: { units: [{ id: 1, cds }] }, where: { ground: {} } } }) } }, cast(id)));
  ok('IH-20', fills({}) === '0,5' && fills({ '~full': 3 }) === '3,5' && fills({}, null) === 'null' && fills({}, HUNT21, 'power_strike') === 'null', 'the kills on the gold button read ' + [fills({}), fills({ '~full': 3 }), fills({}, null), fills({}, HUNT21, 'power_strike')].join(' | '));
  /* IH-21 */
  let hear = null;
  const cs21 = { timeline: { subscribe: (fn) => { hear = fn; return () => {}; } }, read: (s) => (s === 'hunt' ? HUNT21 : null) }, at21 = M.targetOf(cs21), blow = (o) => hear({ type: 'dmg', u: 1, t: 7, amount: 5, ability: 'basic', ...o });
  blow({}); ok('IH-21', at21.unit === 7, 'after a plain blow the target is ' + at21.unit);
  blow({ t: 8, ability: 'power_strike' }); blow({ t: 9, follow: true }); blow({ t: 10, dot: true }); blow({ t: 11, u: 2 });
  ok('IH-21', at21.unit === 7, 'a skill, a follow-up, a bleed or another hero moved it to ' + at21.unit);
  const held = { unit: 7 }, live = { hp: 5 }, down = { hp: 0 };
  ok('IH-21', M.heldView(held, live, 1000) === live && M.heldView(held, down, 2000) === down && M.heldView(held, down, 2600) === null && M.heldView({ unit: 8 }, down, 2000) === null, 'a creature that fell leaves at once, or stands on');
  /* the struck one has fallen and the hero walks to the next of the pack: the frame names the next, never nothing */
  const hps = { 7: 0, 9: 30 }, csN = { now: () => 5000, read: (s) => (s === 'hunt' ? HUNT21 : null), live: { gainsSince: () => ({ playedAt: () => ({ heroes: { 1: { target: 9 } } }) }) },
    timeline: { kindOf: () => 'rat', hpAt: (u) => (u in hps ? { hp: hps[u], maxHp: 40 } : null), serverNowAt: (n) => n, delayMs: () => 0 } };
  const names = (unit, alive) => (M.shownTarget(csN, { unit, alive }, 5000) || {}).hp;
  ok('IH-21', names(7) === 30 && names(9) === 30 && names(null) === 30, 'between two creatures the frame shows ' + names(7) + ' health, want the next one\'s 30');
  hps[9] = 0; ok('IH-21', names(7) === undefined && names(7, { unit: 7, ms: 4000 }) === 0, 'with nobody left the frame does not empty after the fall');
  /* IH-27 */
  const pauper = MONSTERS.shrouded_pauper, king = Object.values(MONSTERS).find((m) => m.boss), rules = { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 400 };
  const on27 = (hunt, floor, run) => ({ live: { tower: () => (floor ? { floor, endsAtMs: null } : null) }, read: (s) => (s === 'hunt' ? { ...HUNT21, hunt_id: hunt } : s === 'tower' ? { hunt: TOWER_RULES.hunt, rules, run: run ? { session: '11111111-0000-4000-8000-00000000000a', start: 1, floor: run } : null } : null) });
  const lv27 = (cs, row = pauper) => M.levelWords(row, cs), word = (n) => t('hud.level') + ' ' + n;
  ok('IH-27', lv27(on27(TOWER_RULES.hunt, 6)) === word(6) && lv27(on27(TOWER_RULES.hunt, 0, 12)) === word(12) && lv27(on27(TOWER_RULES.hunt, 40), king) === t('widgets.boss_level', { n: 40 }), 'on Floors 6, 12 and 40 the frame reads ' + [lv27(on27(TOWER_RULES.hunt, 6)), lv27(on27(TOWER_RULES.hunt, 0, 12)), lv27(on27(TOWER_RULES.hunt, 40), king)]);
  ok('IH-27', lv27(on27(TOWER_RULES.hunt, 0)) === '' && lv27(on27('mill_cellar', 6)) === word(monsterLevelOf(pauper)), 'with no floor known it reads ' + lv27(on27(TOWER_RULES.hunt, 0)) + ', on a hunting ground ' + lv27(on27('mill_cellar', 6)));
  /* the Level its page shows, not the one it pays by (owner 2026-12-22: the Rat King reads about 10, not 25), on his ground and called out alike */
  const kings = ['rat_king', 'rat_king_called'].map((id) => lv27(on27('millrace_sewer', 0), MONSTERS[id]));
  ok('IH-27', kings.every((x) => x === t('widgets.boss_level', { n: 10 })), 'the Rat King on his ground and called out reads ' + kings.join(' and '));
  /* IH-28 */
  const seat = { seat: 0, aggro: true }, seen28 = (n, card) => M.seatSeen(seat, { leaderSeat: 0, roster: { members: Array(n).fill(seat) } }, card), flat = (x) => +x.leads + '' + +x.seen.aggro;
  ok('IH-28', [seen28(1, true), seen28(2, true), seen28(1, false)].map(flat).join() === '00,11,11' && seat.aggro, 'crown and Targeted alone, in a party of two and with the switch off: ' + [seen28(1, true), seen28(2, true), seen28(1, false)].map(flat));
  /* IH-29 */
  let tell29 = null, sid29 = 's1';
  const cs29 = { timeline: { subscribe: (fn) => { tell29 = fn; return () => {}; }, kindOf: (u) => (u === 190 ? 'rat_king' : 'rat') }, read: (s) => (s === 'hunt' ? { ...HUNT21, session_id: sid29 } : null) };
  const on29 = () => [M.bleedOn(cs29, 190), M.bleedOn(cs29, 101), M.bleedOn(cs29, null, 'rat_king')].join(), ev29 = (type, t, more) => tell29({ type, t, status: 'bleed', ...more });
  const said29 = [on29()];
  ev29('status_on', 190, { stacks: 2 }); ev29('status_on', 101, { stacks: 1 }); tell29({ type: 'status_on', t: 190, status: 'chill', stacks: 4 }); said29.push(on29());
  for (let i = 0; i < 6; i++) ev29('status_on', 190); said29.push(on29());
  ev29('status_off', 190); tell29({ type: 'death', u: 101 }); said29.push(on29());
  ev29('status_on', 190, { stacks: 3 }); sid29 = 's2'; ev29('status_on', 101, { stacks: 1 }); said29.push(on29());
  ok('IH-29', said29.join(' ') === '0,0,0 2,1,2 5,1,5 0,0,0 0,1,0', 'the Rat King, a rat and "the Rat King" by name bleed ' + said29.join(' '));
  /* IH-30 */
  const cs30 = on27('mill_cellar', 0), frame30 = (id) => Number((/\d+$/.exec(M.levelWords(MONSTERS[id], cs30)) || [])[0]), wrong30 = [];
  const met30 = Object.values(OPEN_GROUNDS).flatMap((g) => residentsOf(g.hunt)).filter((m) => Number.isInteger(m.level));
  for (const m of met30) if (frame30(m.id) !== m.level) wrong30.push(m.name + ' ' + frame30(m.id) + ', its ground says ' + m.level);
  for (const c of Object.values(BOSS_CALLS)) if (frame30(c.monster) !== shownLevelOf(MONSTERS[c.of])) wrong30.push('called, ' + c.Boss + ' ' + frame30(c.monster) + ', its page says ' + shownLevelOf(MONSTERS[c.of]));
  for (const m of M.bestiaryIndex().flatMap((g) => g.monsters)) if (m.level !== shownLevelOf(MONSTERS[m.id])) wrong30.push('in the Bestiary, ' + m.name + ' ' + m.level);
  ok('IH-30', met30.length > 60 && frame30('rat_king') === 10 && frame30('drain_rat_called') === frame30('drain_rat') && !wrong30.length, 'the frame reads ' + (wrong30.slice(0, 4).join('; ') || met30.length + ' creatures, the Rat King ' + frame30('rat_king')));
  /* IH-32 */
  const saved = { preset: 0, presets: [], role: 'tank', supply_source: 'mine', on_empty: 'end', store: [{ id: 'salted_shrimp', kind: 'heal', partner: 'cooked_shrimp', heals: 72, price: 3 }],
    slots: [use('salted_shrimp', 60), use('cooked_shrimp', 60)] };
  const in32 = (hunt_id, ended = false) => ({ read: (k) => (k === 'hunt_settings' ? saved : k === 'hunt' ? { ...HUNT21, hunt_id, ended } : k === 'inventory' ? {} : null) });
  const says32 = (cs, n) => { const set = M.settingsInHunt(cs), p = M.supplyPlan('food', [0], set, { count: () => 0 }), own = M.supplyPlan('food', [1], set, { count: () => n });
    return [p.next && p.next.price, own.low, M.costLine({ type: 'consume', id: 'salted_shrimp' }, { bag: [], store: set.store, set }), M.lowItems(cs, { manaMax: 50 }).length].join(); };
  const free32 = says32(in32('mill_pond'), 5), paid32 = says32(in32('mill_cellar'), 5), over32 = says32(in32('mill_pond', true), 5);
  ok('IH-32', free32 === '0,false,Cost: 1 Salted Shrimp (0 g),0', 'in his room the food reads ' + free32);
  ok('IH-32', paid32.startsWith(',true,Cost: 1 Salted Shrimp') && !paid32.includes('(0 g)') && paid32.endsWith(',2') && over32 === paid32, 'elsewhere it reads ' + paid32 + ', after his hunt ' + over32);
  /* IH-37 */
  const cs37 = ({ bag = 0, stored = 2299, count = 301, left = null, other = false, slot = use('cooked_shrimp', 60) }) => ({ read: (k) => (k === 'hunt_settings' ? { ...saved, slots: [{ ...slot, count }] } : k === 'inventory' ? (bag ? { cooked_shrimp: bag } : {})
    : k === 'bank' ? { cooked_shrimp: stored } : k === 'hunt' && left !== null ? { ...HUNT21, session: { ...HUNT21.session, bag: [{ item: other ? 'turnip_juice' : 'cooked_shrimp', left }] } } : null) });
  const says37 = (o, n, named = true) => { const cs = cs37(o), w = M.whereOf(cs, { id: 'cooked_shrimp', n }, named ? M.settingsInHunt(cs).slots[0] : null); return [w.n, w.stored, w.auto].join(); };
  const all37 = (o) => { const r = (M.usableOf(cs37(o)) || []).find((x) => x.id === 'cooked_shrimp'); return r ? r.qty : 0; };
  ok('IH-37', all37({}) === 2299 && all37({ bag: 40 }) === 2339 && all37({ stored: 1998, left: 301 }) === 2299, 'all a hero can use reads ' + [all37({}), all37({ bag: 40 }), all37({ stored: 1998, left: 301 })]);
  ok('IH-37', all37({ stored: 1998, left: 0 }) === 1998 && all37({ stored: 1998, left: 5, other: true }) === 0, 'a supply used up in a hunt, or one it never set out with, reads ' + [all37({ stored: 1998, left: 0 }), all37({ stored: 1998, left: 5, other: true })]);
  ok('IH-37', says37({}, 2299) === '2299,2299,true' && says37({ stored: 1998, left: 301 }, 2299) === '2299,1998,true', 'the food reads ' + says37({}, 2299) + ', in a hunt ' + says37({ stored: 1998, left: 301 }, 2299));
  ok('IH-37', says37({ stored: 0, bag: 5, count: 5 }, 5) === '5,0,false' && says37({}, 0, false) === '2299,2299,false', 'an empty Storage, or a food on no slot, is used by itself');
  /* the red outline: with nothing in the bag and no Shop rule behind it, Storage's 2,299 are no alarm, and an empty Storage is */
  const low37 = (o) => { const cs = cs37(o), set = { ...M.settingsInHunt(cs), supplySource: 'bag', onEmpty: 'stop' }, all = M.usableOf(cs) || []; const p = M.supplyPlan('food', [0], set, { count: (_, id) => (all.find((x) => x.id === id) || { qty: 0 }).qty }); return p.next ? p.low : 'out'; };
  ok('IH-37', low37({}) === false && low37({ stored: 1998, left: 3 }) === false && low37({ stored: 0, bag: 3 }) === true && low37({ stored: 0 }) === 'out', 'the warning reads ' + [low37({}), low37({ stored: 1998, left: 3 }), low37({ stored: 0, bag: 3 }), low37({ stored: 0 })]);
  ok('IH-37', M.usedInHunts([cs37({ slot: use('salted_shrimp', 60) }), cs37({})], 'cooked_shrimp') && !M.usedInHunts([cs37({})], 'turnip_juice') && !M.usedInHunts([cs37({ slot: { ...use('cooked_shrimp', 60), enabled: false } })], 'cooked_shrimp'),
    'Storage\'s tip names a food no hero uses, or not one a hero does');
  /* IH-33 */
  const hero33 = (id, o = {}) => ({ id, side: 'hero', kind: 'hero', alive: true, statuses: [], cds: {}, shield: 0, reacts: [], ...o });
  const QC = { id: 'quarry_chain', sig: true, on: 'hit_taken', do: 'boon', to: 'self', status: 'guarded', ms: 4000, clockMs: 6000 };
  const me33 = hero33(1, { signature: 'quarry_chain', reacts: [QC] }), pal33 = hero33(2), foe33 = { id: 9, side: 'monster', kind: 'rat_king', alive: true, statuses: [], cds: {} };
  const book33 = openEffects({ units: [me33, pal33, foe33] }, 10000), before33 = [me33, pal33, foe33];
  const after33 = [{ ...me33, cds: { '~r:quarry_chain': 16500 }, shield: 80, shieldBy: 2, statuses: [{ s: 'guarded', src: 1, left: 2500 }, { s: 'poison', src: 9, left: 5000 }] }, pal33, foe33];
  M.noteEffects(book33, { units: after33 }, before33, [{ type: 'status_on', t: 1, status: 'guarded', stacks: 1, atMs: 10500 }, { type: 'cast', u: 2, ability: 'protective_ward', atMs: 10600 },
    { type: 'shield', u: 2, t: 1, amount: 120, atMs: 10600 }, { type: 'status_on', t: 1, status: 'poison', stacks: 1, atMs: 11000 }], 12000);
  const at33 = (t, shield = 80) => M.effectCells({ list: effectsAt(book33, 1, t), signatures: ['quarry_chain'] }, { unit: 1, at: t, shield });
  const line33 = (c) => [c.good, c.bad].map((l) => l.map((x) => [x.key, x.state, x.n].join(':')).join(' ')).join(' | ');
  ok('IH-33', line33(at33(10400)) === 'worn:ready: | ', 'before the blow the row reads ' + line33(at33(10400)));
  ok('IH-33', line33(at33(12500)) === 'worn:on:2000 shield:shield:on:80 | status:poison:on:4500', 'at work it reads ' + line33(at33(12500)));
  ok('IH-33', line33(at33(15000)).startsWith('worn:wait:1500 '), 'waiting it reads ' + line33(at33(15000)));
  /* two at work, one a slot group: a cell and a wait each */
  const two33 = { signature: 'quarry_chain', signatures: ['quarry_chain', 'lychgate_leggings'] }, was33 = [hero33(1, two33)], bk33 = openEffects({ units: was33 }, 10000);
  M.noteEffects(bk33, { units: [hero33(1, { ...two33, cds: { '~r:quarry_chain': 16500, '~r:lychgate_leggings': 19000 } })] }, was33, [], 12000);
  const pair33 = line33(M.effectCells({ list: effectsAt(bk33, 1, 15000), signatures: two33.signatures }, { unit: 1, at: 15000 }));
  ok('IH-33', pair33 === 'worn:wait:1500 worn:lychgate_leggings:wait:4000 | ', 'two Signatures at work read ' + pair33);
  const names33 = new Map([[1, 'Marlow'], [2, 'Wren']]), tip33 = (c) => !c ? '' : M.effectTipHtml(c, names33, 1).replace(/<[^>]*>/g, '|').replace(/\|+/g, '|'), [worn33, ward33] = at33(12500).good, bad33 = at33(12500).bad[0];
  ok('IH-33', ['Guarded', 'Takes 10% less damage.', 'Source|Quarry Chain'].every((w) => tip33(worn33).includes(w)) && !tip33(worn33).includes('Cast By'), 'Quarry Chain\'s effect says ' + tip33(worn33));
  ok('IH-33', ['Absorbs 80 damage.', 'Source|Protective Ward', 'Cast By|Wren'].every((w) => tip33(ward33).includes(w)), 'a friend\'s shield says ' + tip33(ward33));
  ok('IH-33', ['Negative Effect', 'Source|' + MONSTERS.rat_king.name].every((w) => tip33(bad33).includes(w)), 'a creature\'s poison says ' + tip33(bad33));
  /* a creature's attack one Counter takes off (Sewer Fever) is as bad for its hero as a poison a cleanse does, and each effect of a creature's has a picture */
  const laid33 = (id) => M.effectCells({ list: [{ u: 1, kind: 'status', id, from: 0, to: 9000, ms: 9000, by: 9, src: { k: 'monster', id: 'rat_king' }, pw: null }], signatures: [] }, { unit: 1, at: 100 });
  const kind33 = Object.values(FOE_ATTACK_SPELLS).filter((a) => a.shape !== 'self' && a.lays).map((a) => a.lays).filter((id) => laid33(id).bad.length !== 1);
  ok('IH-33', !kind33.length, 'a creature\'s attack stands with the good effects: ' + kind33.join());
  const bare33 = Object.keys(STATUSES).filter((id) => !existsSync(new URL('../' + laid33(id).good.concat(laid33(id).bad)[0].icon, import.meta.url)));
  ok('IH-33', !bare33.length, 'no picture for ' + bare33.join());
  /* (the bar shows what stands on a hero: a status an ability lays on its enemy, a pull, a lift or a Trait's mark leaves on one, or a creature's own attack lays on itself is not told there) */
  const onFoe33 = new Set(['pulled', 'hauled', 'steady', 'kept', ...Object.values(FOE_ATTACK_SPELLS).filter((a) => a.shape === 'self' && a.lays).map((a) => a.lays), ...Object.values(ABILITIES).filter((a) => a.status && a.target !== 'self' && a.target !== 'ally').map((a) => a.status),
    ...(Object.values(ABILITIES).some((a) => a.fuses) ? ['panicked'] : []), ...Object.values(ABILITIES).filter((a) => a.patch && STATUSES[a.patch].lays).map((a) => STATUSES[a.patch].lays)]);
  const mute33 = Object.keys(STATUSES).filter((id) => !onFoe33.has(id) && !STATUSES[id].ground && !STATUSES[id].parry && !M.tellEffect({ kind: 'status', id, amt: null, pw: null }, null) && (harmful(STATUSES[id]) ? !['stun', 'silence'].some((w) => id.includes(w)) : true));
  ok('IH-33', !mute33.length, 'an effect says nothing of what it does: ' + mute33.join());
  /* Tyler 2026-12-27, on Stepped Up: a shared shield, and its faster attacks left out. An effect of several parts tells each */
  const told33 = (id, o = {}) => M.tellEffect({ kind: 'status', id, amt: null, pw: null, n: 1, ...o }, null), PARTS33 = ['quickPm', 'takenPm', 'unseen', 'dealtPm', 'healCutPm', 'slowPm', 'armorPm'];
  const half33 = Object.keys(STATUSES).filter((id) => { const n = PARTS33.filter((k) => STATUSES[id][k]).length; return n > 1 && told33(id).split('. ').length !== n; });
  ok('IH-33', !half33.length, 'an effect tells one of its parts alone: ' + half33.join());
  ok('IH-33', told33('stepped_up') === 'Basic attacks are 100% faster. Takes 7% less damage.', 'Stepped Up says ' + told33('stepped_up'));
  ok('IH-33', told33('hasks_price', { pw: 700 }) === 'Takes 7% more damage. Receives 25% less healing.', "Hask's Price says " + told33('hasks_price', { pw: 700 }));
  ok('IH-33', told33('grudge', { n: 3 }).includes('90%'), 'three of Grudge say ' + told33('grudge', { n: 3 }));
  const lone33 = (id) => M.effectCells({ list: [{ u: 1, kind: 'status', id, from: 0, to: 9000, ms: 9000, by: 1, src: null, pw: null, n: 1 }], signatures: [] }, { unit: 1, at: 100 }).good[0];
  ok('IH-33', lone33('stepped_up').icon.endsWith('/fx_stepped_up.png'), 'Stepped Up is drawn as ' + lone33('stepped_up').icon);
  ok('IH-33', lone33('dug_in').icon.endsWith('/dug_in.png') && tip33(lone33('dug_in')).includes('Source|Dug In'), 'Dug In met mid-hunt is drawn as ' + lone33('dug_in').icon + ' and says ' + tip33(lone33('dug_in')));
  const res33 = {}, cs33 = { record: { residue: res33 }, setResidue: (k, v) => { res33[k] = v; } }, flips33 = [0, 1].map(() => { M.flipEffects(cs33); return res33[SETTING33.bind.field]; });
  ok('IH-33', flips33.join() === 'false,true', 'the switch in Combat Rules sets the pick in Settings to ' + flips33.join());
  ok('IH-33', SETTING33.default === true && SETTING33.bind.field === 'statusFx', 'the effects are off for a hero whose player never chose');
  const bar33 = M.barHtml(), more33 = bar33.slice(bar33.indexOf('hi-pop is-more'), bar33.indexOf('hi-row"'));
  ok('IH-33', !/<button|role="switch"/.test(M.effectsHtml()), 'a control stands with the effects over the bar');
  ok('IH-33', bar33.split('hi-fx-switch').length === 2 && more33.includes('hi-fx-switch'), 'the Status Effects switch is not the one row of Combat Rules, More');
  /* IH-34 */
  const rows34 = (id) => { const k = castOf({ type: 'ability', id }, {}); return (M.landsWords(k) + ' ' + M.effectRows(k)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
  const extra = Object.values(ABILITIES).filter((a) => a.few || a.vsStatus || a.opens || a.leechPm || a.selfStatus || a.patch || (a.fx && a.fx.cleanse));
  ok('IH-34', Object.keys(ABILITIES).every((id) => !/(^|[^\d.,])0%/.test(rows34(id))), 'an ability lists a row of 0%: ' + Object.keys(ABILITIES).filter((id) => /(^|[^\d.,])0%/.test(rows34(id))));
  ok('IH-34', extra.length > 7 && extra.every((a) => M.effectRows(castOf({ type: 'ability', id: a.id }, {})) !== ''), 'an ability says nothing of what it adds: ' + extra.filter((a) => M.effectRows(castOf({ type: 'ability', id: a.id }, {})) === '').map((a) => a.id));
  const odd = Object.keys(ABILITIES).filter((id) => /undefined|NaN|null|ironhud\.|[{}]/.test(rows34(id)));
  ok('IH-34', !odd.length, 'broken words on ' + odd.map((id) => id + ': ' + rows34(id)));
  const want34 = { burning_blades: /^Extra Damage \d+% of Basic Attack × 3 Duration 10s Applies Burning/, every_blade: /^Damage per Second \d+% of Basic Attack Duration 8s$/, harrow: /Enemies with Bleed \+40% Damage$/, red_harvest: /Healing 40% of Damage Dealt$/,
    stand_fast: /^8% of Max Health Damage Taken −\d+% for 6s$/, dig_in: /^24% of Max Health over 8s$/, clear_spring: /Removes Harmful Effects$/, give_it_back: /^Per Hit Taken \d+% of Basic Attack Duration 8s$/, let_fly: /^Damage per Second \d+% of Basic Attack Duration 8s$/, short_fuse: /Area Damage \d+% of Basic Attack$/, firepot: /Burning Ground 6s Damage per Second \d+% of Basic Attack$/ };
  const off34 = Object.keys(want34).filter((id) => !want34[id].test(rows34(id)));
  ok('IH-34', !off34.length, 'the rows read ' + off34.map((id) => id + ': ' + rows34(id)));
  ok('IH-34', DISCIPLINE_IDS.every((d) => typeof en['arm_' + d] === 'string' || typeof enIron['arm_' + d] === 'string'), 'a lock has no word for a weapon type: ' + DISCIPLINE_IDS.filter((d) => !enIron['arm_' + d]));
  /* IH-22 */
  const said = [['a', 'old'], ['b', 'now'], ['c', 'now']].map(([key, hunt]) => ({ key, hunt }));
  ok('IH-22', M.feedLines(said, 'now').map((l) => l.key).join() === 'c,b', 'the feed reads ' + M.feedLines(said, 'now').map((l) => l.key));
  /* IH-23 */
  const csT = { read: (s) => (s === 'hunt' ? HUNT21 : null), liveLink: { engine: { gainsSince: () => ({ figures: () => ({ kinds: { rat: 3 } }) }) } } }, kills = (o) => M.taskKills(csT, { hunt: 'mill_cellar', monster: 'rat', kills: 4, target: 9, done: false, ...o });
  ok('IH-23', kills({}) === 7 && kills({ hunt: 'the_sewer' }) === 4 && kills({ monster: 'wasp' }) === 4 && kills({ kills: 7 }) === 8 && kills({ kills: 9, done: true }) === 9, 'a task of 4 with 3 kills since reads ' + kills({}) + ', elsewhere ' + kills({ hunt: 'the_sewer' }) + ', near its end ' + kills({ kills: 7 }));
  /* IH-24 */
  const tip = (id, o = {}) => M.tipHtml(id, { rule: 'keep', ...o }), sword = underIron(() => tip('practice_sword')), story = 'keeping the monsters on you';
  ok('IH-24', !sword.includes(story) && !sword.includes(t('panes.used_for')) && sword.includes(t('bag.iv_rule')), 'a sword\'s tip under the switch still carries an old line');
  ok('IH-24', tip('practice_sword').includes(t('panes.used_for')) && tip('practice_sword').includes(t('panes.loot_plan')), 'the switch off changed the tip');
  const helm = underIron(() => tip('bronze_helm', { worn: null }));
  ok('IH-24', helm.includes('<dt>' + t('satchel.defense') + '</dt>') && !/<dt>[^<]*armor/i.test(helm), 'armor\'s number is not Defense, as the Inventory says it');
  /* IH-7 */
  const own = Object.keys(M.words.en).filter((k) => /^(ir|ground)_/.test(k));
  ok('IH-7', own.length > 100, 'only ' + own.length + ' of the HUD\'s own words');
  for (const [lang, table] of Object.entries(M.words)) for (const k of own) ok('IH-7', !!table[k] && tokens(table[k]) === tokens(M.words.en[k]), lang + ' ' + k + ' is ' + JSON.stringify(table[k]));
  return reds;
}

const MUTANTS = [
  ['IH-1', 'the fire grows a stage late', { hearthStage: (x) => Math.max(0, hearthStage(x) - (x > 0.5 ? 1 : 0)) }],
  ['IH-1', 'health and mana swapped', { channelAt: (x, y) => channelAt(99 - x, y) }],
  ['IH-1', 'the channels fill from the top', { channelAt: (x, y) => channelAt(x, 99 - y) }],
  ['IH-2', 'the picks stop at the last', { nextGroundLoot: (m) => GROUND_LOOT[Math.min(GROUND_LOOT.length - 1, GROUND_LOOT.indexOf(m) + 1)] }],
  ['IH-2', 'Rare Only shows a dear common item', { showsOnGround: (m, id, lv) => showsOnGround(m === 'rare' ? 'value' : m, id, lv) }],
  ['IH-2', 'Valuables hides the gold', { showsOnGround: (m, id, lv) => id !== LOOT_FALL.coins && showsOnGround(m, id, lv) }],
  ['IH-2', 'Show Loot says only what it is', { groundTip: () => en.ground_tip }],
  ['IH-2', 'Valuables shows everything', { showsOnGround: (m, id, lv) => showsOnGround(m === 'value' ? 'all' : m, id, lv) }],
  ['IH-37', 'the gold lies over the fight', { layUnder: (ctx, [x, y], paint) => { paint(ctx); } }],
  ['IH-3', 'the feed keeps the first order', { lootOrder: (seen, loot) => { for (const l of loot) seen.set(l.item, l.count); return [...seen.keys()]; } }],
  ['IH-3', 'a first kill\'s gold is no loot', { withGold: (items) => items.slice(-6) }],
  ['IH-4', 'an undrawn window is dropped', { dockPlan: (p, t) => { const d = dockPlan(p, t); return { ...d, sockets: d.sockets.filter((r) => DOCK_ICONS[r.id]) }; } }],
  ['IH-4', 'the rows keep the launcher\'s order', { dockPlan: (p, t) => ({ ...dockPlan(p, t), sockets: p.filter((e) => e.row).map((e) => e.row).concat(t) }) }],
  ['IH-5', 'what is still to come reads 0m', { timeLeft: (ms) => (ms === 0 ? '0m' : timeLeft(ms)) }],
  ['IH-5', 'the unit stands apart from its number', { shortTime: (ms) => shortTime(ms).replace(/(\d)([hm])/g, '$1 $2') }],
  ['IH-6', 'a plate over the Ultimate\'s picture', { sheet: SHEET.replace('border: 0; border-image: none; box-shadow: none; background: url(\'../../assets/ui/iron/hud/act-gold', 'background: url(\'../../assets/ui/iron/hud/act-gold') }],
  ['IH-6', 'a rule outside the switch', { sheet: SHEET + '\n.hs-widget { opacity: 0; }' }],
  ['IH-6', 'a picture that is not there', { sheet: SHEET + '\n:root[data-ui="iron"] .x { background: url("../../assets/ui/iron/hud/no-such.png"); }' }],
  ['IH-6', 'the art is not published', { publish: PUBLISH.filter((p) => !p.startsWith(ART)) }],
  ['IH-8', 'a section\'s tab is its place in the list', { analyzer: () => { let i = 0; return renderAnalyzer({ doc: null }).replace(/(class="ha-sec" data-sec="\w+" data-tab=")\w+/g, (_, a) => a + i++); } }],
  ['IH-9', 'the talent card rings Character (the coach\'s old way)', { ringPlan: (c, at) => ringPlan(c, at).filter((q) => !q.endsWith('"talents"]')).map((q) => q.replace(/:not\(:has\([^)]*\)\)/, '')) }],
  ['IH-9', 'the Talents socket rings while its window is open', { ringPlan: (c, at) => ['.hs-launchers [data-hs-open="talents"]'].concat(ringPlan(c, at)) }],
  ['IH-10', 'the pop-up stays in page order', { sheet: SHEET.replace(/\.hs-widget:has\(\.hi-pop\.is-open\)\s*\{[^}]*\}/, '') }],
  ['IH-10', 'a pop-up opens under Chat', { sheet: SHEET.replace('.hi-menu.is-open, .hi-pop.is-open, .hb-tip.is-on', '.hi-menu.is-open, .hb-tip.is-on') }],
  ['IH-11', 'the pieces stay visible under a window', { sheet: SHEET.replace(/:root\[data-ui="iron"\] \.hs-widget\.is-under-dock :is\(\.hi-bar, \.hi-piece\) \{[^}]*\}/, '') }],
  ['IH-12', 'the card leaves its column for a strip over the field', { coachBeside: () => null }],
  ['IH-12', 'the docked card keeps 260 px under a wider column', { coachColumn: () => null }],
  ['IH-12', 'the docked card widens into the bar', { coachColumn: (l, cw, col) => col[0].width }],
  ['IH-12', 'the card narrows into the bar', { coachBeside: (l, cw, bars) => (bars.length ? Math.min(...bars.map((q) => q.left)) - l : null) }],
  ['IH-12', 'the sheet keeps the card 260 wide', { sheet: SHEET.replace(/width: var\(--coach-cw, 260px\)/, 'width: 260px') }],
  ['IH-26', 'a tip is cut to the room it finds', { tipTop: (c, need, way, h, gap) => tipTop(c, 40, way, h, gap) }],
  ['IH-26', 'a tip lies over what is in its column', { tipTop: (c, need, way, h, gap) => tipTop(c, need, [], h, gap) }],
  ['IH-13', 'food stands among the abilities', { barGroups: (b, r) => { const x = barGroups(b, r); x.groups[1].at.push(...x.supplies.food.splice(0)); return x; } }],
  ['IH-13', 'a Healer reads Attack first', { barGroups: (b) => barGroups(b, 'melee') }],
  ['IH-13', 'a full bar offers a slot', { groupCells: (at, free, open, o) => groupCells(at, free ?? 9, open, o) }],
  ['IH-13', 'a locked ability is offered as free', { groupOffers: (...a) => groupOffers(...a).map((o) => ({ add: [...o.add, ...o.later.map((x) => x.id)], later: [] })) }],
  ['IH-13', 'a lock never opens', { groupOffers: (g, s, d, k) => groupOffers(g, s, d, { ...k, melee: { level: 1 } }) }],
  ['IH-13', 'the keyboard cannot reach a free slot', { rowsHtml: (c, ...a) => rowsHtml(c.map((x) => (x.empty && !x.plus && !x.later ? { ...x, slot: null } : x)), ...a) }],
  ['IH-13', 'a new ability takes the first gap', { barGroups: (b, r) => { const x = barGroups(b, r); return { ...x, next: x.free[0] ?? null }; } }],
  ['IH-13', 'a drop stays inside its group', { mayMove: (p, from, to) => mayMove(p, from, to) && (to === null || p.groups.some((x) => x.at.includes(from) && x.at.includes(to))) }],
  ['IH-14', 'a lock says no skill', { slotState: (...a) => ({ ...slotState(...a), skill: undefined }) }],
  ['IH-14', 'every condition reads as unmet', { unmetOf: (sl, r) => (r ? sl.conditions.map((c, i) => ({ c, now: r[i].now })) : []) }],
  ['IH-14', 'a cooldown hides behind the mana', { slotState: (sl, why, c, x) => slotState(sl, why, why && why.code === 'mana' ? null : c, x) }],
  ['IH-14', 'a switched-off slot reads ready', { slotState: (sl, ...a) => slotState({ ...sl, enabled: true }, ...a) }],
  ['IH-15', 'low is never backed', { supplyPlan: (...a) => ({ ...supplyPlan(...a), backed: false }) }],
  ['IH-15', 'a switched-off rule is used', { supplyPlan: (k, at, set, o) => supplyPlan(k, at, { ...set, slots: set.slots.map((x) => ({ ...x, enabled: true })) }, o) }],
  ['IH-15', 'a Shop slot never shows the hero\'s own', { supplyPlan: (k, at, set, o) => supplyPlan(k, at, set, { ...o, count: (sl, id) => (sl.action.id === id ? o.count(sl, id) : 0) }) }],
  ['IH-15', 'the shop is not counted', { supplyPlan: (k, at, set, o) => supplyPlan(k, at, { ...set, store: [] }, o) }],
  ['IH-37', 'Storage is left out', { usableOf: (cs) => carriedOf(cs) }],
  ['IH-37', 'a hunt counts any food in Storage', { usableOf: (cs) => { const m = new Map((carriedOf(cs) || []).map((r) => [r.id, r.qty])); for (const r of bankOf(cs) || []) m.set(r.id, (m.get(r.id) || 0) + r.qty); return [...m].map(([id, qty]) => ({ id, qty })); } }],
  ['IH-37', 'a food no slot names is said to be used', { whereOf: (...a) => ({ ...whereOf(...a), auto: true }) }],
  ['IH-37', 'any food in Storage is said to be used', { usedInHunts: () => true }],
  ['IH-16', 'a tank falls back where everyone does', { useLines: (x, r) => useLines(x, r, 'melee') }],
  ['IH-16', 'the food line is the lowest rule', { useLines: (x, r, w) => ({ ...useLines(x, r, w), food: 45 }) }],
  ['IH-16', 'the line lies on the other ring', { linePixels: (at, l, p) => linePixels(at, !l, p) }],
  ['IH-16', 'the line is measured from the top', { linePixels: (at, l, p) => linePixels(1 - at, l, p) }],
  ['IH-20', 'the gold button never says how many kills', { filledNow: () => null }],
  ['IH-17', 'the percent runs past its ends', { stepPct: (v, by) => v + by * 5 }],
  ['IH-18', 'an offer lost what it restores', { offersOf: (...a) => offersOf(...a).map((o) => ({ ...o, amount: null })) }],
  ['IH-18', 'the shop stands before the bag', { offersOf: (...a) => offersOf(...a).reverse() }],
  ['IH-18', 'all of it lands at once', { splitOf: (n) => ({ now: n, rest: 0 }) }],
  ['IH-35', 'the Shop\'s ammunition is read as an item', { equipTipHtml: (c, id, ...a) => { if (!ITEMS[id]) throw new TypeError('rangeAtkB'); return equipTipHtml(c, id, ...a); } }],
  ['IH-36', 'only what is carried is offered (the window Tyler had)', { ammoOffers: (n) => ({ list: carriedFor(n.role, n.bag, n.worn, n.skills, n.arm).map((r) => ({ ...r, from: 'bag' })), get: [] }) }],
  ['IH-36', 'worn ammunition that ran out reads as the one fired', { firingFor: () => null }],
  ['IH-36', 'the weakest stands first', { ammoOffers: (n) => { const x = ammoOffers(n); return { ...x, list: x.list.reverse() }; } }],
  ['IH-36', 'the bar keeps its old ammo first', { pickShot: (bar) => bar }],
  ['IH-36', 'a slot with a condition is overwritten', { pickShot: (bar, id, add) => pickShot(bar.map((w) => w && { ...w, conditions: [] }), id, add) }],
  ['IH-19', 'the Equipment slot offers food', { carriedFor: (role, bag, worn) => bag.filter((r) => r.id !== worn).map((r) => ({ ...r, short: null })) }],
  ['IH-19', 'a Wand hero has a whetstone slot', { lastSlotOf: (r) => lastSlotOf(r) || 'whetstone' }],
  ['IH-19', 'a worn whetstone is not shown', { supplyPlan: (k, ...a) => ({ ...supplyPlan(k, ...a), ...(k === 'ammo' ? { next: null } : {}) }) }],
  ['IH-31', 'a crossbow over arrows wears no ! (owner 2026-12-23: a bow switched for a crossbow)', { supplyPlan: (k, l, s, o) => supplyPlan(k, l, { ...s, arm: null }, o), noShot: (s, ...a) => noShot({ ...s, arm: null }, ...a) }],
  ['IH-31', 'the empty slot says Bow or Crossbow to every shooter', { emptySocketTip: (of, dry) => emptySocketTip(of, dry) }],
  ['IH-31', 'an empty slot wears no !', { supplyPlan: (...a) => ({ ...supplyPlan(...a), dry: false }) }],
  ['IH-31', 'a melee hero is told to change ammo', { noShot: (s, ...a) => noShot({ ...s, role: 'ranger' }, ...a) }],
  ['IH-31', 'the ! flashes before the bag comes', { noShot: (s, w, bag, k) => noShot(s, w, bag || [], k) }],
  ['IH-20', 'a press changes the bar itself', { withPress: (b, ...a) => { const o = withPress(b, ...a); if (o) o.forEach((w, i) => { b[i] = w; }); return o; } }],
  ['IH-20', 'a full bar takes a supply', { withSupply: (b, ...a) => withSupply(b, ...a) || b }],
  ['IH-5', 'a new hunt reads 0m', { lengthWords: shortTime }],
  ['IH-21', 'a skill marks its target', { targetOf: (cs) => { const at = { unit: null }; cs.timeline.subscribe((ev) => { if (ev.u === 1) at.unit = ev.t; }); return at; } }],
  ['IH-21', 'the frame goes out at each kill', { heldView: (_at, v) => (v && v.hp > 0 ? v : null) }],
  ['IH-21', 'the frame waits for the next blow', { shownTarget: (cs, at, now) => shownTarget({ ...cs, live: null }, at, now) }],
  ['IH-27', 'the frame reads the creature\'s own row', { levelWords: (row) => levelWords(row, null) }],
  ['IH-27', 'a boss reads the Level he pays by', { levelWords: (row, cs) => levelWords({ ...row, shownLevel: undefined }, cs) }],
  ['IH-27', 'an unknown floor reads the row', { levelWords: (row, cs) => levelWords(row, cs) || levelWords(row, null) }],
  ['IH-30', 'the frame reads the Level the fight uses', { levelWords: (row, cs) => levelWords(row && { ...row, shownLevel: undefined }, cs) }],
  ['IH-30', 'a called boss reads the Level he fights at', { levelWords: (row, cs) => levelWords(row && row.called ? { ...row, called: false, shownLevel: undefined } : row, cs) }],
  ['IH-30', 'the Bestiary\'s list reads the Level the fight uses', { bestiaryIndex: () => bestiaryIndex().map((g) => ({ ...g, monsters: g.monsters.map((m) => ({ ...m, level: monsterLevelOf(MONSTERS[m.id]) })) })) }],
  ['IH-28', 'a lone hero leads itself', { seatSeen: (m, party) => seatSeen(m, party, false) }],
  ['IH-29', 'every creature shows the worst Bleed on the field', { bleedOn: (cs) => Math.max(bleedOn(cs, 190), bleedOn(cs, 101)) }],
  ['IH-32', 'his room names the shop\'s price', { settingsInHunt: settingsOf }],
  ['IH-32', 'every room is free', { settingsInHunt: (cs) => settingsInHunt({ read: (k) => (k === 'hunt' ? { ...cs.read(k), hunt_id: 'mill_pond', ended: false } : cs.read(k)) }) }],
  ['IH-32', 'ten left of a food nothing takes is low', { supplyPlan: (k, at, set, o) => supplyPlan(k, at, { ...set, free: false }, o) }],
  ['IH-33', 'a bad effect stands with the good', { effectCells: (f, o) => { const c = effectCells(f, o); return { good: c.good.concat(c.bad), bad: [] }; } }],
  ['IH-33', 'a shield shows what it began with', { effectCells: (f, o) => effectCells(f, { ...o, shield: null }) }],
  ['IH-33', 'an effect names no source', { effectTipHtml: (c, n, u) => effectTipHtml({ ...c, x: { ...c.x, src: null } }, n, u) }],
  ['IH-33', 'an effect of two parts tells the last alone', { tellEffect: (...a) => tellEffect(...a).split('. ').pop() }],
  ['IH-33', 'Stepped Up wears the shared shield', { effectCells: (f, o) => { const c = effectCells(f, o); for (const x of c.good) x.icon = x.icon.replace('fx_stepped_up', 'fx_shield'); return c; } }],
  ['IH-33', 'only the first Signature shows', { effectCells: (f, o) => effectCells({ ...f, signatures: f.signatures.slice(0, 1) }, o) }],
  ['IH-33', 'an effect says nothing of what it does', { tellEffect: () => '' }],
  ['IH-33', 'the switch stands on the bar again', { effectsHtml: () => effectsHtml() + '<button type="button" role="switch"></button>' }],
  ['IH-33', 'the switch is lost from Combat Rules', { barHtml: () => REAL.barHtml().replace('hi-fx-switch', '') }],
  ['IH-33', 'the switch only turns on', { flipEffects: (cs) => cs.setResidue('statusFx', true) }],
  ['IH-33', 'a blow in the swing is not told', { noteEffects: (b, w, u, _e, at) => noteEffects(b, w, u, [], at) }],
  ['IH-34', 'a row of nothing is listed', { effectRows: (k) => effectRows(k) + '<i>Damage per Second</i> <b>0%</b>' }],
  ['IH-34', 'what an ability adds is left out', { effectRows: () => '' }],
  ['IH-34', 'only the number is said', { landsWords: (k) => String(k.row.hitPm) }],
  ['IH-25', 'a gap waits over Leave Party', { keepsRow: (_i, _c, h, own) => h && own > 1 }],
  ['IH-22', 'the list counts as short as it is', { fullFeed: (q) => q }],
  ['IH-22', 'the last hunt\'s blows stay', { feedLines: (l) => [...l].reverse() }],
  ['IH-22', 'the oldest line stands first', { feedLines: (l, s) => feedLines(l, s).reverse() }],
  ['IH-23', 'the list waits for the save', { taskKills: (_cs, x) => x.kills }],
  ['IH-23', 'a task is finished before the server says so', { taskKills: (cs, x) => (x.done ? x.kills : Math.min(x.target, taskKills(cs, x) + 1)) }],
  ['IH-24', 'the tip is today\'s', { tipHtml: (...a) => { const d = globalThis.document; delete globalThis.document; try { return tipHtml(...a); } finally { if (d) globalThis.document = d; } } }],
  ['IH-7', 'a language lost a word', { words: { en, pt, pl: { ...pl, ir_gold: undefined } } }],
  ['IH-7', 'a translation lost its {name}', { words: { en, pt: { ...pt, ir_remove_tip: 'Remover do grupo' }, pl } }],
];

const reds = check(REAL);
if (process.argv.includes('--selftest')) {
  let bad = reds.length;
  for (const r of reds) console.log('✗ clean run is red: ' + r);
  for (const [id, name, patch] of MUTANTS) {
    const hit = check({ ...REAL, ...patch }).some((r) => r.startsWith(id + ' '));
    console.log((hit ? '✓ ' : '✗ ') + id + ' ' + name + (hit ? '' : ' was not caught'));
    if (!hit) bad++;
  }
  process.exit(bad ? 1 : 0);
}
for (const r of reds) console.log('✗ ' + r);
if (!reds.length) console.log('✓ iron-hud: IH-1 to IH-37 hold');
process.exit(reds.length ? 1 : 0);
