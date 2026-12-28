// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower.js — THE BURNING TOWER (loaded on its first open: ./tower-door.js): THE CLIMB DRAWN AS THE HEARTH'S CHIMNEY, AND THE HEARTH CHEST.
//
// The design of record: docs/planning/PRIORITY_BOARD.md "2026-11-14 The Burning Tower" (origin/lane/d-burning-tower) §2 how a climb runs,
// §5 (c) the chest's one menu, §8 the window's words; the look is direction A "The Chimney" (Tyler 2026-11-16, art/review/tower-mocks).
// The server half is 2027-04-24-tower-climb.sql, 2027-04-27-tower-chest.sql and 2027-04-28-tower-section.sql. The Great Hearth's tap opens it
// (src/data/world/stations.js), only while the server sends the `tower` section (its switch, src/data/shell-windows.js `section`); with the
// switch off the Hearth opens the bag as before and nothing here exists. One component: a docked window on a desktop, a slide-out sheet on
// a phone (the window manager's).
//
// THREE TABS (the Catacombs' only with its section). Climb: THE TOWER (../tower-stage.js: the chimney, a landing every 10th floor in its key's metal, the dark above the best, the
// heroes on it: you, your party, the field's rivals when the server sends a field) beside the column of labels (Best Floor, Next Key and
// its ticks, what a climb pays), and on the foot the Start Floor beside Enter. A start is picked by tapping a landing or in the Start Floor
// select, both the same pick, and both only the CHECKPOINTS the server lists (Tyler 2026-11-16: every landing up to the hero's best, a
// party's lowest seat's; the highest by default). Chest: ./tower-chest.js. Catacombs (./tower-catacombs.js, only while the server sends the
// `catacomb` section): the Unmarked Catacombs' descent, its wings, vault doors and keys. The Story link shows Tyler's text. Every number is the section's
// (CLAUDE.md §1, §6): the window works none out and sends only the picked checkpoint. Enter is off, and says why above it, for what the
// screen already knows (a hunt, a seat that does not lead its party, the door's Level from the server's `entry_gates` section with each seat
// under it, Tyler 2026-11-18; a checkpoint the server did not list); the server still judges
// (hr_tower_start), and a refusal re-reads the character so the list on screen is the server's again.
// ════════════════════════════════════════════════════════════════════════
import { towerOf, keyForLanding, nextKeyLanding } from '../../session/tower-sections.js';
import { TOWER_FIRST_GOLD, towerLevelAt } from '../../data/tower.js';
import { startClimb } from '../../session/tower-intents.js';
import { wearForStart } from '../../session/carry-on-intents.js';
import { goingOwn, starterOf } from '../go-ask.js';
import { huntOf, sessionModeOfHunt } from '../../session/hunt-sections.js';
import { beforeLines, FOOD_WEAK_ID } from '../hunt-go.js';
import { partyMembershipOf, partyPeopleOf } from '../../session/party-sections.js';
import { towerGateOf } from '../../session/gate-sections.js';
import { nameOf, carriedOf } from '../../session/item-sections.js';
import { idleSupplies } from '../widgets/analyzer.js';
import { itemNameFor } from '../widgets/bits.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { outfitSprite } from '../../data/hunt-outfits.js';
import { PIXEL_DIR } from '../../data/item-art.js';
import { text, cls, attr, prop, rows } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { moreHtml } from '../more.js';
import '../../data/text/late/tower.js';
import '../../data/text/late/catacomb.js';
import { leaderJobHolds } from '../job-words.js';
import { leaveOrDisband } from '../widgets/party-panel.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent } from '../intent-words.js';
import { actStopJobs, actStopYard, doorHolds } from '../stop-jobs.js';
import { rankWords } from '../tower-words.js';
import { stageHtml, stageModel, patchStage, climbLabels, scrollToFloor } from '../tower-stage.js';
import { chestHtml, patchChest, actChest } from './tower-chest.js';
import { catacombOf } from '../../session/catacomb-sections.js';
import { catacombHtml, patchCatacombs, actCatacomb } from './tower-catacombs.js';
import { afterHtml, patchAfter, actAfter } from './hunt-after-pane.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { holdAsks } from '../armed-ask.js';

/* THE NEW INTERFACE'S BODY (?ui=iron: ./tower-iron.js and its sheet), fetched on the window's first open while the switch is on. It paints and takes its
   own marks; every pick and press it shares with this window is answered here. */
const IRON = bodyLoader(new URL('./tower-iron.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../styles/iron-tower.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-tower'));

/* The tabs, in order, each with its label row. Catacombs (./tower-catacombs.js) shows only while the server sends the `catacomb` section
   (the unmarked_catacombs switch, 2027-05-08-catacombs.sql). */
const TABS = Object.freeze(['climb', 'catacomb', 'chest']);
const TAB_WORDS = Object.freeze({ climb: 'tower.tab_climb', catacomb: 'catacomb.tab', chest: 'tower.tab_chest' });
/** Is tab `id` offered now (a Catacombs tab needs its section)? Pure over the sections. */
const offered = (cs, id) => TABS.includes(id) && (id !== 'catacomb' || !!catacombOf(cs));
const STORY = Object.freeze(['tower.story_1', 'tower.story_2', 'tower.story_3', 'tower.story_4', 'tower.story_5']);
/* the Climb column's label rows, in order: [id, label row] (each value is filled from the section, a row the server does not say hidden) */
const STATS = Object.freeze([['xp', 'tower.stat_xp'], ['death', 'tower.stat_death'], ['uses', 'tower.stat_uses'], ['time', 'tower.stat_time'],
  ['party', 'tower.stat_party']]);
const SCRATCH = new WeakMap();
/* Display scratch per CharacterSession: the tab, the story shown, the checkpoint picked (null: the highest the server lists), the stage
   brought to the hero once a showing, the re-read an opening owes (`stale`), the chest's (the key and the key family shown), the
   Catacombs tab's (the wing pressed, the door picked per wing, the doors brought to the pick once a showing). */
export const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) {
    s = holdAsks('tower', { tab: 'climb', story: false, landing: null, scrolled: false, key: null, fam: null, pending: false, msg: '', result: null, stale: false,
      wing: null, doors: {}, catScrolled: false, closeOnHunt: false, folded: {}, leaveAsk: false }, { leaveAsk: false });
    SCRATCH.set(cs, s);
  }
  return s;
};

/** The checkpoint Enter starts after: the one picked here while the server still lists it, else the highest whose next floor's monsters are
    at most LANDING_REACH over `level` (the door's, the server's: the party's lowest), else the lowest (playtest loop 16: a second climb started at Floor 41
    by default, Level 41 monsters against Level 16 heroes, knocked out in 11 seconds), else null. With no `level`, the best. Pure. */
export const LANDING_REACH = 10;
export function landingPicked(sc, tw, level = null) {
  if (!tw || !tw.checkpoints.length) return null;
  if (sc.landing !== null && tw.checkpoints.includes(sc.landing)) return sc.landing;
  if (!Number.isInteger(level)) return tw.checkpoints[tw.checkpoints.length - 1];
  const fit = tw.checkpoints.filter((c) => towerLevelAt(c + 1) <= level + LANDING_REACH);
  return fit.length ? fit[fit.length - 1] : tw.checkpoints[0];
}
/** The Level the door reads for `cs`'s party, or null. Pure. */
export const doorLevel = (cs) => { const g = towerGateOf(cs); return g ? g.level : null; };

/** Why Enter is off now, said above it, or '' when the server is to judge. Only what the screen already knows from the server's record. */
export function enterBlock(cs, tw, landing, peers) {
  const h = huntOf(cs);
  if (h && !h.ended && h.huntId === tw.hunt) return t('tower.off_climbing');
  /* a hero in training, at a job (1073) or out hunting goes nowhere: its own, or an own hero's in its party, each by name */
  const holds = doorHolds(cs, peers);
  if (holds.length) return holds.map((x) => x.words).join(' ');
  /* a party climbs together on its leader's press (hr_tower_start: every seat or none, from its lowest seat's checkpoints) */
  const party = partyMembershipOf(cs);
  if (party && !starterOf(cs, peers)) return t('tower.off_leader');
  /* THE DOOR'S LEVEL (2027-05-05-entry-gates.sql, Tyler 2026-11-18): the server's gate, this hero's and every seat's (`ok`). Enter waits for
     it: a gate not read yet is locked, never guessed open */
  const gate = towerGateOf(cs);
  if (!gate) return t('tower.off_checking');
  if (!gate.ok) return t('tower.off_level', { level: gate.need });
  if (!tw.checkpoints.length) return t('tower.off_no_start');
  if (landing === null || !tw.checkpoints.includes(landing)) return t('tower.off_pick');
  return '';
}

/** The heroes the tower shows: you (on the floor you climb now, else your best), your party's other seats where the server stands them (on
    the climb's floor while they climb it with you, else at their bests), and the field's rivals when the server sends a field. Every floor
    the section's. Pure over the sections. */
export function climbHeroes(cs, tw) {
  const party = partyMembershipOf(cs);
  const seatOf = (seat) => { const s = party ? party.seats.find((x) => x.seat === seat) : null; return s || {}; };
  const you = { who: 'you', name: nameOf(cs) || t('away.your_hero'), floor: tw.run && tw.run.floor !== null ? tw.run.floor : tw.bestFloor, sprite: heroSprite(cs), dye: heroDye(cs) };
  /* each in its own colors, the party's people row's (QA pass 10 F9: two Melee heroes were one face); the field's rows send no colors */
  const people = partyPeopleOf(cs), dyeOf = (seat) => { const x = people.get(seat); return x ? x.dye : null; };
  const seats = tw.party.map((p) => ({ who: 'party', name: p.name, floor: p.floor, sprite: outfitSprite(p.outfit, seatOf(p.seat).role, seatOf(p.seat).weapon), dye: dyeOf(p.seat) }));
  const field = tw.field ? tw.field.above.concat(tw.field.below).map((r) => ({ who: 'rival', name: r.name, floor: r.floor, sprite: outfitSprite(r.outfit, null) })) : [];
  return [you].concat(seats, field);
}

/** WHEN THE HUNT ENDS, FOLDED AT A DOOR (the Climb's and the Catacombs'; Tyler 2026-12-19: one headline, one next step): the hero's one plan
    (./hunt-after-pane.js) behind a link that says its own name, so the door is the Start and Enter. patchFoldedAfter opens it where it must be read. */
export const foldedAfterHtml = () => moreHtml(afterHtml(), 'tt-after-more', t('away.when_ends'));
/** The fold as the plan stands: gone with no plan from the server; open while a run or hunt goes (its line is all the door says then) and, as the
    window opens, when the plan is anything but waiting in town (a yard's fee is gold, never folded away: DESIGN_STANDARDS §3). Display only. */
export function patchFoldedAfter(pane, sc, hunting) {
  const fold = pane.querySelector('.tt-after-more');
  if (!fold) return;
  const sec = fold.querySelector('.hw-after'), pick = fold.querySelector('.hw-after-pick');
  prop(fold, 'hidden', !sec || sec.hidden);
  const key = pane.getAttribute('data-pane');
  if (hunting) fold.open = true;
  else if (!sc.folded[key] && pick && pick.value) { sc.folded[key] = true; fold.open = pick.value !== 'wait'; }
}

/** The skeleton (built once per opening). */
export function renderTower(ctx) {
  if (ctx && ctx.character) { const sc = scratchOf(ctx.character); sc.msg = ''; sc.result = null; sc.story = false; sc.scrolled = false; sc.catScrolled = false; sc.stale = true; sc.closeOnHunt = false; sc.folded = {}; }
  if (ctx && uiIron(ctx.doc)) {
    /* opened anew it is the Burning Tower's own tab, whatever stood here last; mid climb or mid wing the tab in use stays (a link's own tab wins: takeTab) */
    const h = ctx.character ? huntOf(ctx.character) : null;
    if (ctx.character && (!h || h.ended)) scratchOf(ctx.character).tab = 'climb';
    return '<div class="bt"></div>';
  }
  return '<div class="tt-tower">'
    + '<div class="tt-top"><div class="hw-tabs" role="tablist">'
    + TABS.map((id, i) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '"'
      + (id === 'catacomb' ? ' hidden' : '') + '>' + esc(t(TAB_WORDS[id])) + '</button>').join('')
    + '</div><button type="button" class="hh-tool is-link tt-story-link" data-hs-act="story" aria-expanded="false">' + esc(t('tower.story_link')) + '</button></div>'
    + '<section class="tt-story" hidden>' + STORY.map((k) => '<p>' + esc(t(k)) + '</p>').join('') + '</section>'
    + '<section class="hw-pane tt-pane" data-pane="climb">'
    + '<p class="tt-now" hidden></p><p class="hs-note tt-locked" hidden></p>'
    + '<div class="tt-climb">' + stageHtml('tt-climb-stage', true)
    + '<div class="tt-side">'
    + '<section class="tt-box tt-best-box"><h3 class="hw-hd-h tt-hd">' + esc(t('tower.best_head')) + '</h3>'
    + '<p class="tt-best"><b class="tt-big"></b><span class="tt-rank" hidden><span class="tt-k">' + esc(t('tower.rank')) + '</span><b class="tt-v"></b></span></p></section>'
    + '<section class="tt-box tt-next"><h3 class="hw-hd-h tt-hd">' + esc(t('tower.next_head')) + '</h3>'
    + '<div class="tt-next-row"><span class="tt-key-well"><img class="tt-key-ico" alt="" width="32" height="32" decoding="async"></span>'
    + '<span class="tt-next-words"><b class="tt-next-name"></b><span class="tt-next-floor"></span><span class="tt-first" hidden></span><span class="tt-pips" aria-hidden="true"></span></span></div></section>'
    + moreHtml('<section class="tt-box tt-rules-box"><h3 class="hw-hd-h tt-hd">' + esc(t('tower.climb_head')) + '</h3><div class="tt-rows">'
    + STATS.map(([id, key]) => '<div class="tt-row" data-row="' + id + '"><span class="tt-k">' + esc(t(key)) + '</span><span class="tt-v"></span></div>').join('')
    + '</div></section>') + '</div></div>'
    /* THE DOOR, on the foot under the tower and its column, read whole and never scrolled away from the press it is for (the Catacombs' foot, 2026-11-18):
       Before entering (audit 2026-11-18 A5: what the bar buys from the store and the gold it is paid from), WHEN THE HUNT ENDS (the
       designer, 2026-11-18: the one plan, run after a climb too, so shown at the door that starts one; ./hunt-after-pane.js), the Start Floor */
    + '<div class="tt-foot tt-climb-foot"><section class="tt-before-box"><h3 class="hw-hd-h tt-hd">' + esc(t('hunts.head_before')) + '</h3><ul class="hw-before tt-before"></ul></section>'
    + '<p class="hw-why tt-off-why"></p><ul class="hw-before tt-gate"></ul>'
    + '<button type="button" class="hh-tool" data-hs-act="leave-party" hidden>' + esc(t('controls.leave_party')) + '</button>'
    /* ONE ROW IS THE DOOR (Tyler 2026-12-19, one next step): the plan folded on its left under its own name, the Start Floor and Enter on its right */
    + foldedAfterHtml() + '<label class="tt-start-row"><span class="tt-k">' + esc(t('tower.start_head')) + '</span>'
    + '<select class="hh-select tt-start-pick" data-hs-act="floor"></select></label>'
    + '<button type="button" class="hh-tool is-primary tt-go" data-hs-act="tower-enter">' + esc(t('controls.enter')) + '</button></div></section>'
    + '<section class="hw-pane tt-pane tk-pane" data-pane="catacomb">' + catacombHtml(foldedAfterHtml()) + '</section>'
    + '<section class="hw-pane tt-pane" data-pane="chest">' + chestHtml() + '</section>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

/* The checkpoints the server lists, as the options of the Start Floor select, each said as the floor the climb starts on (the one after
   the landing; 0 is floor 1); the picked one selected, off while a press is out or the server lists none. */
function patchStarts(sel, tw, picked, pending) {
  rows(sel, tw.checkpoints.map((l) => ({ l })), {
    key: (r) => String(r.l),
    build: () => sel.ownerDocument.createElement('option'),
    patch: (o, r) => { attr(o, 'value', String(r.l)); text(o, t('tower.start_floor', { floor: r.l + 1 })); },
  });
  prop(sel, 'value', picked === null ? '' : String(picked));
  prop(sel, 'disabled', pending || !tw.checkpoints.length);
}

/* One label row of the Climb column: its value, or hidden when the server does not say it. */
function stat(root, id, value) {
  const row = root.querySelector('.tt-row[data-row="' + id + '"]');
  prop(row, 'hidden', !value);
  text(row.querySelector('.tt-v'), value || '');
}

/** BEFORE ENTERING, AS A HUNT'S CARD SAYS IT (audit 2026-11-18 A5: a Level 9 hero climbed 19 floors on 56 Salted Shrimp from the store, 794 gp, with no
    word before Enter): the bar's food, drink, runes and ammo with the store's prices, the stamina and the gold the store is paid from (hunt-go.js
    beforeLines, the Hunts page's own reader, so the two never disagree; the stamina is the bar's clock). Not while a hunt or a climb runs (the hunt bag is spent then), and never a
    line about a death this mode takes nothing for (session-modes.js: no Blessings used). A hunt card's line joins its parts with ". " ("Food: 14
    Wheat Bread. Carried: 5 Cooked Shrimp, put it on the bar"); the Tower's labels stand one a line (tower.js text table: labels, not sentences).
    Display only: the server judges the press. */
export function towerBeforeLines(cs, tw, peers = []) {
  const h = huntOf(cs);
  if ((h && !h.ended) || tw.run) return [];
  const mode = sessionModeOfHunt(tw.hunt);
  /* the stamina is the bar's own clock, right under the window (and the rules' Uses row says a climb drains it) */
  return (beforeLines(cs, { hunt: tw.hunt }) || []).filter((l) => l.id !== FOOD_WEAK_ID && l.id !== 'stamina' && (mode.blessings || l.id !== 'blessings'))
    .flatMap((l) => l.text.split('. ').map((text, i) => ({ id: l.id + (i ? ':' + i : ''), text, short: l.short }))).concat(partyIdleFood(cs, peers));
}

/** EVERY OTHER OWN HERO OF THE PARTY'S UNUSED FOOD (playtest loop 15: a healer knocked out on Floor 41 with 439 Cooked Shrimp off the bar, the panel naming
    only the leader's): its biggest stack of own food or drink the bar never names, one line a hero. Pure. */
export function partyIdleFood(cs, peers) {
  const p = partyMembershipOf(cs);
  return !p ? [] : (peers || []).filter((h) => h && h !== cs && partyMembershipOf(h) && partyMembershipOf(h).id === p.id).flatMap((h) => {
    const best = idleSupplies(h, carriedOf(h) || []).sort((a, b) => b.count - a.count)[0];
    return best ? [{ id: 'idle:' + h.slot, text: t('tower.before_idle', { name: nameOf(h) || '', qty: whole(best.count), item: itemNameFor(best.item, best.count) }), short: true }] : [];
  });
}

/* NEXT KEY: the first landing past the best that gives a key (the server's key rows), its floor, and a tick a floor climbed of its last ten. */
function patchNext(root, tw) {
  const every = tw.rules.landingEvery, next = nextKeyLanding(tw);
  const k = next === null ? null : keyForLanding(tw, next);
  const box = root.querySelector('.tt-next');
  prop(box, 'hidden', !k);
  if (!k) return;
  attr(box.querySelector('.tt-key-ico'), 'src', PIXEL_DIR + k.item + '.png');
  /* THE FIRST CLIMBS PAY: the next landing this account has not been paid for, whichever of its heroes cleared the last (1591) */
  const first = TOWER_FIRST_GOLD.find((x) => x.landing > (tw.firstPaid === null ? tw.bestFloor : tw.firstPaid)), pay = box.querySelector('.tt-first');
  prop(pay, 'hidden', !first);
  text(pay, first ? t('tower.first_gold', { floor: first.landing, gold: whole(first.gold) }) : '');
  text(box.querySelector('.tt-next-name'), k.name || '');
  text(box.querySelector('.tt-next-floor'), t('tower.start_floor', { floor: next }));
  const lit = tw.bestFloor - (next - every);
  rows(box.querySelector('.tt-pips'), Array.from({ length: every }, (_, i) => i), {
    key: (i) => String(i),
    build: () => root.ownerDocument.createElement('span'),
    patch: (el, i) => { attr(el, 'class', 'tt-pip' + (i < lit ? ' is-on' : '')); },
  });
}

/* THE CLIMB TAB, every line from the section. */
function patchClimb(root, cs, tw, sc, peers) {
  const name = nameOf(cs) || t('away.your_hero');
  const run = tw.run;
  const now = root.querySelector('.tt-now');
  prop(now, 'hidden', !run);
  text(now, run ? t(run.floor !== null ? 'tower.run_now' : 'tower.run_ready', { name, floor: run.floor !== null ? run.floor : run.start }) : '');
  /* UNDER THE DOOR'S LEVEL (the server's gate): what the Tower is and when it opens, on top, and no door to dress for (2026-12-18) */
  const door = towerGateOf(cs), locked = !run && !!door && door.level < door.need;
  prop(root.querySelector('.tt-locked'), 'hidden', !locked);
  text(root.querySelector('.tt-locked'), locked ? t('tower.locked', { level: door.need }) : '');
  cls(root.querySelector('.tt-climb-foot'), 'is-locked', locked);
  const landing = landingPicked(sc, tw, doorLevel(cs));
  /* the tower: the heroes on it, every landing to a little past the highest of them, the picked one's Start, the next key's */
  const heroes = climbHeroes(cs, tw);
  const stage = root.querySelector('.tt-climb-stage');
  const m = stageModel(tw, { heroes, labels: climbLabels(tw, landing), ticks: true, run: null });
  patchStage(stage, m);
  if (!sc.scrolled) sc.scrolled = scrollToFloor(stage, m, Math.max(tw.bestFloor, landing === null ? 0 : landing));
  prop(root.querySelector('.tt-best-box'), 'hidden', !(tw.bestFloor > 0));
  text(root.querySelector('.tt-big'), tw.bestFloor > 0 ? whole(tw.bestFloor) : '');
  const rank = root.querySelector('.tt-rank');
  prop(rank, 'hidden', !tw.field);
  text(rank.querySelector('.tt-v'), rankWords(tw.field));
  patchNext(root, tw);
  const p = tw.pays;
  stat(root, 'xp', p ? t('tower.xp_pct', { pct: p.xpPm / 10 }) : '');
  stat(root, 'death', p && p.deathLossPm === 0 ? t('tower.none') : '');
  stat(root, 'uses', p && p.stamina ? t('tower.uses_value') : '');
  stat(root, 'time', t('tower.time_value', { floor: tw.rules.floorLimitMs / 60000 }));
  /* in a party the climb starts where every seat has been: the server's own checkpoints, read from its lowest seat's record */
  stat(root, 'party', partyMembershipOf(cs) && tw.checkpoints.length ? t('tower.start_floor', { floor: tw.checkpoints[tw.checkpoints.length - 1] + 1 }) : '');
  const out = huntOf(cs);
  cls(root.querySelector('.tt-climb-foot'), 'is-running', !!out && !out.ended);
  patchStarts(root.querySelector('.tt-start-pick'), tw, landing, sc.pending);
  rows(root.querySelector('.tt-before'), towerBeforeLines(cs, tw, peers), {
    key: (l) => l.id,
    build: () => { const li = root.ownerDocument.createElement('li'); li.className = 'hw-before-line'; return li; },
    patch: (li, l) => { text(li, l.text); cls(li, 'is-short', l.short); },
  });
  const block = enterBlock(cs, tw, landing, peers);
  const go = root.querySelector('.tt-go');
  prop(go, 'disabled', sc.pending || !!block);
  attr(go, 'data-off-why', block || null);
  attr(go, 'data-landing', landing === null ? null : String(landing));
  text(root.querySelector('.tt-off-why'), block);
  /* a member held by the party leader's job is offered the way out beside the reason (QA pass 8) */
  prop(root.querySelector('.tt-climb-foot [data-hs-act="leave-party"]'), 'hidden', !leaderJobHolds(cs, peers, block));
  /* while the door's Level holds Enter off, each seat under it by name and the server's Level ("Bran: Level 8") */
  const gate = towerGateOf(cs);
  const seats = gate && !gate.ok && block === t('tower.off_level', { level: gate.need }) ? gate.short : [];
  rows(root.querySelector('.tt-gate'), seats, {
    key: (x) => x.name,
    build: () => { const li = root.ownerDocument.createElement('li'); li.className = 'hw-before-line is-short'; return li; },
    patch: (li, x) => { text(li, t('tower.seat_level', { name: x.name, level: x.level })); },
  });
}

renderTower.patch = function patchTower(body, ctx) {
  const cs = ctx.character;
  const root = body.querySelector('.tt-tower, .bt');
  if (!cs || !root) return;
  const tw = towerOf(cs);
  /* the switch went off (or the section is not the server's shape): the window has nothing true to say */
  if (!tw) { if (ctx.wm && typeof ctx.wm.close === 'function') ctx.wm.close('tower'); return; }
  const sc = scratchOf(cs);
  /* THE WAY IN, CLEARED, as the Hunts window's is (QA pass 13: at 1280x720 the window lay over the climb it had started, its tabs and Enter row cut) */
  const out = huntOf(cs), hunting = !!out && !out.ended;
  if (sc.closeOnHunt && hunting) {
    sc.closeOnHunt = false;
    const by = typeof ctx.wm.backTo === 'function' ? ctx.wm.backTo('tower') : null;   // ...and the window whose link opened it (Havora's Hearth tab)
    queueMicrotask(() => { ctx.wm.close('tower'); if (by && by !== 'tower') ctx.wm.close(by);
      /* ...and what else lay open: the Hunts window under this one came back over the climb (playtest loop 3, 2026-12-20) */
      if (ctx.wm.clearWay) ctx.wm.clearWay(); });
  }
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('tower') : null;
  if (want && offered(cs, want)) { sc.tab = want; sc.msg = ''; sc.story = false; }
  /* THE CATACOMBS TAB only while the server sends its section: switched off, the tab is gone and the window shows the Climb */
  const cat = catacombOf(cs);
  if (!offered(cs, sc.tab)) sc.tab = 'climb';
  /* THE BOARD MOVES WITHOUT THIS HERO: another player's climb changes its rank and rivals, which only its own envelope states (QA gate
     2026-11-17: "Rank #2" stood until a reload). One re-read each opening, in town (a climb's own re-reads keep it fresh while it runs);
     the account's other heroes re-read when one of its climbs ends (src/session/account-session.js). */
  if (sc.stale) { sc.stale = false; if (!hunting && typeof cs.load === 'function') cs.load(); }
  if (root.classList.contains('bt')) {
    if (!IRON.body) { text(root, IRON.words()); IRON.load(() => ctx.refresh('tower')); return; }
    IRON.body.patchIron(root, ctx, tw, sc);
    return;
  }
  prop(root.querySelector('.hw-tab[data-tab="catacomb"]'), 'hidden', !cat);
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.tt-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
  /* the Story is the Tower's (Tyler's, locked): the Catacombs tab draws none (its story is the designer's draft for Tyler) */
  if (sc.tab === 'catacomb') sc.story = false;
  prop(root.querySelector('.tt-story-link'), 'hidden', sc.tab === 'catacomb');
  prop(root.querySelector('.tt-story'), 'hidden', !sc.story);
  attr(root.querySelector('.tt-story-link'), 'aria-expanded', String(sc.story));
  text(root.querySelector('.tt-story-link'), t(sc.story ? 'tower.story_hide' : 'tower.story_link'));
  if (sc.tab === 'climb') patchClimb(root, cs, tw, sc, ctx.peers());
  else if (sc.tab === 'catacomb' && cat) patchCatacombs(root.querySelector('[data-pane="catacomb"]'), cs, cat, sc, towerBeforeLines, ctx.peers());
  else patchChest(root.querySelector('[data-pane="chest"]'), cs, tw, sc);
  /* WHEN THE HUNT ENDS at both doors (a climb's end and a descent's run the hero's plan as a hunt's does): the server's choice and fee,
     off while a press is out; while a run or hunt goes, that run's own plan (frozen at Enter) */
  const pane = root.querySelector('[data-pane="' + sc.tab + '"]');
  if (sc.tab !== 'chest') patchAfter(pane, ctx, { off: sc.pending, now: hunting });
  if (sc.tab !== 'chest') patchFoldedAfter(pane, sc, hunting);
  /* the answer to a press stands in the shown tab's foot, over the press it answers: under the foot it lay on Start and Enter (QA pass 13) */
  const msg = root.querySelector('.hh-intent-msg'), foot = pane.querySelector('.tt-foot');
  if (msg.parentNode !== foot) foot.append(msg);
  text(msg, sc.msg);
};

/* THE BAND'S NAME (window-head.js paintHead): on the Catacombs tab the window is the Catacombs' ("Unmarked Catacombs"), else the row's own
   title (The Burning Tower). Read from the tab the window shows, only while the server offers it. */
renderTower.title = function titleTower(ctx) {
  const cs = ctx && ctx.character;
  if (cs && uiIron(ctx.doc)) return null;   // its tabs name the place; the band keeps the window's own
  return cs && scratchOf(cs).tab === 'catacomb' && offered(cs, 'catacomb') ? t('catacomb.title') : null;
};

/* A pick, from the select or a landing tapped on the tower: only a checkpoint the server lists (anything else is ignored). */
function pick(sc, tw, value) {
  const l = Number(value);
  if (!Number.isSafeInteger(l) || !tw.checkpoints.includes(l)) return false;
  sc.landing = l; sc.msg = '';
  return true;
}

renderTower.act = function actTower(ctx, body, action, ev, el) {
  const cs = ctx.character;
  if (!cs) return false;
  const sc = scratchOf(cs);
  const repaint = () => ctx.refresh('tower');
  const tw = towerOf(cs);
  if (!tw) return false;
  if (uiIron(ctx.doc)) {
    const root = body.querySelector('.bt'), r = root && IRON.body ? IRON.body.actIron(ctx, root, sc, action, ev, el, repaint) : false;
    if (r !== null) return r;
  } else if (ev.type !== 'click' && ev.type !== 'change') return false;
  if (action === 'floor') { if (ev.type === 'change') { pick(sc, tw, el.value); repaint(); } return true; }
  if (actCatacomb(ctx, cs, sc, action, ev, el, repaint)) return true;
  /* When the hunt ends: the one select at both doors (its change); ONE hr_hunt_after_set, and the answer's section repaints it */
  if (action === 'after' || action === 'after-wear') return actAfter(ctx, action, ev, el, (send) => runIntent(sc, repaint, send, t('away.saving'), () => '', cs));
  if (ev.type !== 'click') return false;
  if (action === 'floor-pick') { if (!sc.pending && pick(sc, tw, el.getAttribute('data-landing'))) repaint(); return true; }
  if (action === 'tab') {
    const id = el.getAttribute('data-tab');
    /* a tab press shows that tab: the Story folds away (QA gate 2026-11-17: it stayed drawn over Climb and Chest) */
    if (offered(cs, id)) { sc.tab = id; sc.msg = ''; sc.story = false; sc.scrolled = false; sc.catScrolled = false; body.scrollTop = 0; repaint(); }
    return true;
  }
  if (action === 'leave-party') { leaveOrDisband(ctx, cs, sc, repaint, 'leave'); return true; }
  if (action === 'stop-training') { actStopYard(ctx, sc, repaint); return true; }
  if (action === 'stop-jobs') { if (!sc.pending && ctx.account) actStopJobs(ctx, sc, repaint, true); return true; }
  if (action === 'story') { sc.story = !sc.story; repaint(); return true; }
  if (actChest(ctx, cs, tw, sc, action, el, repaint)) return true;
  if (sc.pending || !ctx.account) return false;
  if (action === 'tower-enter') {
    const landing = landingPicked(sc, tw, doorLevel(cs));
    if (enterBlock(cs, tw, landing, ctx.peers())) { repaint(); return true; }
    const by = starterOf(cs, ctx.peers());
    /* the door's "Wear upgrades" line is kept: the climbing own heroes are dressed first (carry-on-intents.js wearForStart) */
    runIntent(sc, repaint, () => wearForStart(ctx.account, by, goingOwn(ctx.peers(), by, partyMembershipOf(by), false)).then(() => startClimb(ctx.account, by, landing)), t('tower.busy_start'),
      () => t('tower.started', { name: nameOf(cs) || t('away.your_hero') }), cs).then((r) => { if (r && r.ok) { sc.closeOnHunt = true; repaint(); } });
    return true;
  }
  return false;
};

/* the new interface's marks say what they are under the mouse */
renderTower.events = Object.freeze(['mouseover', 'mouseout']);
