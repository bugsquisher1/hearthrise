// ════════════════════════════════════════════════════════════════════════
// src/shell/quest-card.js — THE QUEST ON SCREEN (src/data/quests.js; fetched by ./quest-door.js).
//
// In town a new account's card is its step of First Steps, or the quest whose View was pressed: what to do, the reward, and a ring on the press that comes
// next, all the way into the window it is about. It has no Got It: it stands until it is done and folds with its dash; a step also has Skip Tutorial. Finished,
// it is a Claim. In a hunt only two speak: the way home from the lesson hunt, and the last step's Claim. Until the first hunt is over the coach's own cards stand.
//
//   questCard(ctx, quests, o, usual)   the card, or null
//   questFootHtml(card)                its reward and its press
//   actQuest(ctx, action, ev)          Claim; a step of First Steps shuts its own window with it (shutsAfter)
//   sendClaim(ctx, sc, repaint, id, btn, slot)    the claim itself, for the card and the Quests window; `slot` the hero picked for a choice
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import '../data/text/late/quests.js';
import { FIRST_STEPS, QUEST_BY_ID } from '../data/quests.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { levelOf } from '../session/character-sections.js';
import { HUNT_TUTORIAL, coachWindow } from '../data/hunt-tutorial.js';
import { LAUNCHER_GROUPS, SHELL_WINDOWS } from '../data/shell-windows.js';
import { currentQuest, paysOf, questsOf, takenAs } from '../session/quest-sections.js';
import { timesWords } from './quest-words.js';
import { freePiecesOf, unopenedOf } from '../session/piece-sections.js';
import { pointsLeft, talentsOf } from '../session/talent-sections.js';
import { bagOf, bankOf, equipmentOf, imbueSectionOf, nameOf } from '../session/item-sections.js';
import { claimQuest } from '../session/quest-intents.js';
import { bossEnding } from '../session/boss-hold.js';
import { bossFought } from './widgets/boss-bar.js';
import { WEAPON_LESSONS } from '../data/cellar-lessons.js';
import { ABILITIES } from '../data/abilities.js';
import { ITEMS } from '../data/items.js';
import { callGateOf } from '../session/gate-sections.js';
import { barAbilities, huntOf, serverNowOf, settingsOf } from '../session/hunt-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { queueOf } from '../session/job-queue.js';
import { partyMembershipOf, seatedWithFriend } from '../session/party-sections.js';
import { summaryClosedFor } from '../hunt-view/summary-recorder.js';
import { uiIron } from '../render/ui-skin.js';
import { phoneLook } from '../render/phone-look.js';
import { t } from '../render/player-text.js';
import { whole } from '../render/format.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { firstPartyOf } from '../session/recruit-sections.js';
import { FIRST_BATCH, FIRST_MEAL, cookOf } from './windows/first-batch.js';
import { huntPendingSlots, wearBlock } from './gear-gate.js';
import { runIntent } from './intent-words.js';
import { equipUpgrades, upgradeOf } from './widgets/upgrade-line.js';
import { bodyLoader } from './body-loader.js';
export { withFirstRare } from './first-rare-door.js';
import { lazySheet } from './lazy-sheet.js';
import { CFG, FOLLOW_TREE, inWin, topOf } from './step-cards.js';
import { isFirst } from './iron-steps.js';
import { abilityName, itemIconHtml, itemNameFor } from './widgets/bits.js';
import { inTownOnly, seenFirst } from './quest-door.js';

/* How long ago a hunt ended for this page: one it watched counts from the moment it saw the end, so a slow answer never lets the Claim in before the report (pressed, it
   left the next step without a card while the boss's card stood behind the window: tests/first-steps-world.mjs, 2026-12-31). Any other counts from the server's end */
const WATCHED = { id: '', at: 0 };
function endedAgo(cs, h) {
  if (!h.ended) { Object.assign(WATCHED, { id: h.sessionId, at: 0 }); return 0; }
  if (WATCHED.id !== h.sessionId) return (serverNowOf(cs) ?? Date.now()) - (h.endedAtMs || 0);
  WATCHED.at ||= Date.now();
  return Date.now() - WATCHED.at;
}
const REPORT_DUE_MS = 8000, REPORT = 'hunt-summary', CLAIM = '.hs-coach-claim';
const ROWS = Object.freeze(Object.fromEntries(HUNT_TUTORIAL.map((r) => [r.id, r])));
/* the hero shown in Work is busy and another is free: that one (played 2026-12-30: Gone Fishing set one hero to work, and Down in the Dirt rang nothing) */
const FREE_HERO = inWin('skills-trade', ':has(.wk-cw[aria-pressed="true"] .wk-cw-job:not(.is-free)) .wk-cw[aria-pressed="false"]:has(.wk-cw-job.is-free)');
/* a job in Work: its trade, the job itself where only that one will do (`one`), Start; its materials in another hero's Inventory: Move to Storage; then a phone's list: its category, the job, its Start; last, the Stop of the job in its way */
const fetchOf = (trade) => inWin('skills-trade', ':has(.wk-tool[data-trade="' + trade + '"][aria-selected="true"]) [data-hs-act="tjob-fetch"]:not([disabled])');
const work = (trade, id, one = false) => [...(one ? [inWin('skills-trade', '.wk-job[data-id="' + id + '"][aria-selected="false"]')] : []), inWin('skills-trade', ':is(.wk, div):has(.wk-tool[data-trade="' + trade + '"][aria-selected="true"]) .wk-start:not([disabled])'),
  inWin('skills-trade', '.wk-tool[data-trade="' + trade + '"][aria-selected="false"]'), ...(id ? [inWin('skills-trade', '[data-hs-act="work-go"][data-id="' + id + '"]:not([disabled])'),
    inWin('skills-trade', '[data-hs-act="tjob-pick"][data-id="' + id + '"][aria-pressed="false"]'), inWin('skills-trade', '.hw-jobs-cat[aria-pressed="false"][data-jobs~="' + id + '"]')] : []), fetchOf(trade), FREE_HERO, ...(one ? [inWin('skills-trade', '[data-hs-act="tjob-stop"]:not([disabled])')] : [])];
/* a job and how many of it: the job, what another hero holds of it, its amount (Work opens on Max, hours of it), Start */
const ordered = (trade, id, n) => { const [pick, ...rest] = work(trade, id, true); return [pick, fetchOf(trade), inWin('skills-trade', ':has(.wk-job[data-id="' + id + '"][aria-selected="true"]) [data-hs-act="wamt"][data-n="' + n + '"][aria-pressed="false"]:not([disabled])'), ...rest]; };
/* Made by Hand is two jobs: the Blank Runes, then the Fire Runes, lined up behind them where there is a Work Queue */
const BLANK = 'cut_stone_b0', FIRE = 'rune_fire_b0', BLANKS = 'rune_blank';
const LINE_UP = [inWin('skills-trade', ':has(.wk-job[data-id="' + FIRE + '"][aria-selected="true"]) [data-hs-act="wqueue"]:not([disabled])'), inWin('skills-trade', '.wk-job[data-id="' + FIRE + '"][aria-selected="false"]'), inWin('skills-trade', '.wk-tool[data-trade="runecutting"][aria-selected="false"]')];
/* the job in the way is the meal the tutorial itself asked for: it may finish, or be left (reviewed 2026-12-31: "cook", then "Press Stop Job" on the same meal) */
const cooking = (ctx) => [ctx.character, ...ctx.peers()].some((p) => { const j = openJobOf(p); return !!j && j.recipe === FIRST_MEAL && !j.due && j.endsAt > (serverNowOf(p) ?? Date.now()); });
/* where a Work quest stands in the Work window: { text?, rings } or null for its own first way. A job under way is waited for, so no second hero is sent to it */
function workWay(ctx, q) {
  const { fact, arg } = QUEST_BY_ID[q.id].done;
  if (fact !== 'worked' || !arg) return null;
  const at = ctx.peers().map((cs) => ({ cs, job: openJobOf(cs), queue: queueOf(cs) })).filter((h) => h.job && h.job.trade === arg);
  if (q.id === 'craft') {
    if (at.some((h) => h.job.recipe === FIRE || (h.queue && h.queue.jobs.some((j) => j.recipe === FIRE)))) return { text: 'quests.one_work_on', rings: [] };
    const one = at.find((h) => h.job.recipe === BLANK && h.queue);
    if (one && uiIron(ctx.doc) && !phoneLook(ctx.doc)) return { text: 'quests.one_craft_next', rings: [inWin('skills-trade', '.wk-cw[data-slot="' + one.cs.slot + '"][aria-pressed="false"]'), ...LINE_UP] };
    if (!at.length && ctx.peers().some((cs) => (bagOf(cs) || []).concat(bankOf(cs) || []).some((r) => r.id === BLANKS && r.qty >= 100))) return { text: 'quests.one_craft_make', rings: work('runecutting', FIRE, true) };
  }
  return at.length ? { text: 'quests.one_work_on', rings: [] } : null;
}
const tabOf = (win, tab) => inWin(win, '[data-tab="' + tab + '"][aria-selected="false"]');
const SEWER = 'millrace_sewer', pick = (hunt) => inWin('hunts', '.hw-hunt[data-hunt="' + hunt + '"][aria-selected="false"]');
const LEECH = 'imbuement_life_leech_1';
/* made, it goes on a helmet: the slot, Imbue in Item Details, then the Imbuement's own Imbue (played 2026-12-30: with one in Storage the ring asked Work for another) */
const WEAR = [inWin('inventory', '[data-hs-act="imbue"][data-imbue="life_leech_1"]:not([disabled])'), inWin('inventory', '.iv-item [data-hs-act="it-slot"][data-slot="helmet"] ~ [data-hs-act="it-slot"][data-slot="helmet"]:not([disabled])'), inWin('inventory', '.hw-slot[data-hs-act="slot"][data-slot="helmet"]')];
const leechHeld = (cs) => (bagOf(cs) || []).concat(bankOf(cs) || []).some((r) => r.id === 'imbue_life_leech_1') || (imbueSectionOf(cs)?.made['life_leech_1'] || []).some((n) => n > 0);
const TREES = [...FOLLOW_TREE, inWin('talents', '.itl-auto[data-on="false"]:not([disabled])'), inWin('talents', '[data-pop="auto"][aria-expanded="false"]')];
const STOP = inWin('hunts', '.hw-enter-holds > div:not([hidden]) [data-hs-act="stop-jobs"]:not([disabled])');
/* the presses inside the quest's own window, deepest first; one not here goes its tutorial row's own way (./launcher-coach.js ringPlan) */
const INSIDE = Object.freeze({ rare: [inWin(REPORT, 'button[data-step="equip"]:not([disabled])')], bar: [inWin(CFG, ':has([data-x="pick"][data-type="ability"][aria-selected="true"]:not(.is-locked)) [data-x="save"]:not([disabled])'), inWin(CFG, '[data-x="pick"][data-type="ability"][aria-selected="false"]:not(.is-held):not(.is-locked):not([disabled])'), inWin(CFG, '[data-x="tab"][data-tab="spells"][aria-selected="false"]')],
  meal: ordered('cooking', FIRST_MEAL, FIRST_BATCH), fish: ordered('fishing', 'fish_b0', 100), cook: ordered('cooking', FIRST_MEAL, 100), farm: [inWin('farm', '[data-hs-act="tend"]:not([disabled])')], talents: TREES, mine: ordered('mining', 'rune_stone_b0', 100), craft: ordered('runecutting', BLANK, 100), loadout: [inWin('hunt-prep', '[data-hs-act="save"].is-primary:not([disabled])'), inWin('hunt-prep', '[data-coach-hook="setup-save"]:not([disabled])')], chest: [inWin('tower', ':is([data-hs-act="ic-open"], [data-hs-act="chest-use"]):not([disabled])'), tabOf('tower', 'chest')],
  risk: [inWin('hunts', '[data-hs-act="limit"][data-to="25"]:not([disabled])'), pick('meadowbrook_thicket')],
  ratking: [inWin('hunts', '[data-hs-act="call-now"]:not([disabled])'), inWin('hunts', ':has(.hw-hunt[data-hunt="' + SEWER + '"][aria-selected="true"]) .hw-hd-tab[data-tab="boss"][aria-selected="false"]'), pick(SEWER), STOP],
  gear: [inWin('shop', ':has([data-tab="buy"][aria-selected="true"]) [data-hs-act="confirm-yes"]:not([disabled])'), inWin('shop', '[data-hs-act="outfit"]:not([disabled])'), inWin('shop', '[data-hs-act="buy"]:not([disabled])'), inWin('shop', '[data-tab="buy"][aria-selected="false"]')],
  again: [inWin('hunts', ':has(.hw-hunt.is-rec):not(:has(.hw-hunt.is-rec[aria-selected="true"])) .hw-hunt.is-rec[aria-selected="false"]'), inWin('hunts', '.hw-primary:not([data-hs-act="call-go"]):not([disabled])'), STOP, inWin('hunts', '.hw-hunt[data-hunt][aria-selected="true"]')],
  temper: [inWin('shop', '[data-hs-act="confirm-yes"]:not([disabled])'), inWin('shop', '[data-hs-act="temper"]:not([disabled])'), inWin('shop', '[data-svc="temper"][aria-pressed="false"]'), tabOf('shop', 'services')],
  friend: [inWin('friends', '[data-hs-act="fr-yes"]:not([disabled])'), inWin('friends', '.so-field input:placeholder-shown'), inWin('friends', '.hf-name:placeholder-shown'), inWin('friends', ':is([data-hs-act="fr-add"], [data-hs-act="ask"]):not([disabled])')], imbue: work('artificing', LEECH, true), house: [inWin('house', '.hw-primary:not([disabled])')], tower: [inWin('tower', '.hw-primary:not([disabled])'), inWin('tower', '.tt-go:not([disabled])'), inWin('tower', '[data-hs-act="stop-jobs"]:not([disabled])')], hearth: [inWin('hearth', '[data-hs-act="flame-burn"]:not([disabled])')], havora: [], training: [] });

/* the Mill Cellar on the map, or its line where a small window has no room for the map; then Start Hunt, or the Stop of a job in its way */
const CELLAR = '.hw-hunt[data-hunt="mill_cellar"]', PICKED = ':has(' + CELLAR + '[aria-selected="true"]) ';
const CELLAR_WAY = [inWin('hunts', PICKED + '.hw-primary:not([data-hs-act="call-go"]):not([disabled])'), inWin('hunts', PICKED + '[data-hs-act="stop-jobs"]:not([disabled])'), inWin('hunts', '.hmap-pin[data-hunt="mill_cellar"][aria-pressed="false"]'), inWin('hunts', CELLAR + '[aria-selected="false"]')];
/* The Sewer's last Level: above it the Rat King is behind the party */
const SEWER_TOP = HUNT_INDEX[SEWER].band[1];

/* the card's claim, for this page: { pending, msg, id, shuts }; `shuts`: the window it closes once the reward is on */
const SC = { pending: false, msg: '', id: null, shuts: null };
/* the other windows a quest's own way goes through */
const ALSO_IN = Object.freeze({ imbue: ['inventory'], task: ['hunts'], talents: ['character'] });   // (Talents is a tab of Character on today's phone)
const say = (q, part, v) => t('quests.one_' + q.id + part, v);
/* is it on the screen, not only in the page */
const onScreen = (doc, sel) => [...(doc.querySelectorAll ? doc.querySelectorAll(sel) : [])].some((el) => el.getClientRects().length > 0);

/* the way to a closed window: its icon, or the group or the phone page that holds it */
function wayTo(ctx, win, id) {
  if (win === CFG) return ['.hb-slot.is-empty.is-plus', '.hb-slot.is-empty'];   // it opens on a slot of the Action Bar
  if (phoneLook(ctx.doc)) return ['.ph-menu [data-hs-open="' + win + '"]', '.ph-base [data-win="' + win + '"]', '.ph-base [data-win="menu"]'];
  const row = SHELL_WINDOWS.find((w) => w.id === win), group = row && 'group' in row ? row.group : null;
  if (row && 'launcher' in row && row.launcher === false) return ['.hi-dock [data-hs-open="' + win + '"]', '.hk-tasks [data-step="quest-' + id + '"]', '.hk-tasks-go[aria-expanded="false"]', '[data-hs-act="setups"]'];   // no icon of its own: its View in the Tasks list, once that is open (played 2026-12-30: the ring stayed on the list's icon and its card over the list), or an older look's corner of the Action Bar
  return ['.hs-launchers [data-hs-open="' + win + '"]', '.hi-dock [data-hs-open="' + win + '"]'].concat(group ? ['.hs-launchers [data-hs-group="' + group + '"]'] : []);
}

/* the frame stands on the menu the window is in, so the card names it (reviewed 2026-12-28: "press Town" was never said) */
function viaOf(ctx, win) {
  const row = SHELL_WINDOWS.find((w) => w.id === win), has = (sel) => !!ctx.doc.querySelector(sel);
  if (!row || !('group' in row) || !(uiIron(ctx.doc) || phoneLook(ctx.doc))) return '';   // an older phone's row is icons without a name: the frame shows the press
  const group = phoneLook(ctx.doc) ? (has('.ph-base [data-win="' + win + '"]') ? null : 'menu') : row.group, menu = LAUNCHER_GROUPS.find((g) => g.id === group);
  return menu ? ' ' + t('quests.via', { menu: menu.label, window: row.label }) : '';
}

const base = (q, here = false) => ({ id: 'quest_' + q.id, quest: q, title: say(q, '_t'), text: say(q, here && q.id !== 'talents' ? '_in' : ''), textIn: null, said: true, whole: true, holdOpen: true, done: null, also: null });

/* what a finished step changed, said on its Claim: the reason it was worth doing (Tyler 2026-12-30: "why their decisions matter") */
const DONE = Object.freeze(['mill_cellar', 'bar', 'task', 'meal', 'gear', 'talents', 'again']);
const beatKing = (cs) => ((callGateOf(cs, 'rat_king') || { have: 0 }).have > 0);
const doneText = (ctx, q) => (DONE.includes(q.id) ? say(q, '_done') : q.id === 'sewer' ? say(q, beatKing(ctx.character) ? '_king' : '_done') : say(q, '_t'));

const PLACED = new WeakSet();   // the accounts whose first Talent Points were placed for them: the Claim says how, where they look at it
function claimCard(ctx, q, top) {
  /* a place to see says what it is where it stands; any other quest says which one was finished */
  const seen = QUEST_BY_ID[q.id].visit;
  return { ...base(q), id: 'quest_claim_' + q.id, claim: true, title: seen ? say(q, '_t') : t('quests.complete'), text: SC.id === q.id && SC.msg ? SC.msg : seen ? say(q, '_in') : q.id === 'talents' && PLACED.has(ctx.account || ctx.character) ? say(q, '_auto') : doneText(ctx, q), win: top, near: false, rings: [CLAIM] };
}

const shutRing = (ctx, top) => (phoneLook(ctx.doc) ? ['.ph-hearth'] : [inWin(top, '[data-hs-close]')]);
/* the Claim waits under what is open: that is closed first */
const shutFirst = (ctx, q, top, words, rings) => ({ ...claimCard(ctx, q, top), claim: false, part: 'shut', text: t(words), rings });

/* a friend's hero leads: only the leader picks the hunt, so nobody else is sent to a Start Hunt they can't press (reviewed 2026-12-29) */
function leaderOf(ctx) {
  const party = seatedWithFriend(ctx.character) ? partyMembershipOf(ctx.character) : null;
  return party && !party.isLeader && party.leaderName ? party.leaderName : '';
}
const ledCard = (q, leader) => ({ ...base(q), part: 'led', text: t('hunts.off_follower', { leader }), win: undefined, near: false, rings: [] });

const tabOfHero = (cs) => ['.char-tab[data-slot="' + cs.slot + '"] .char-tab-main', '.char-tab[data-slot="' + cs.slot + '"]'];

/* an older phone cooks and shops from lists of its own, and keeps Talents in Character: those cards name its presses (played on one, 2026-12-30 and 31) */
export const olderText = (q, text) => (['meal', 'gear', 'talents'].includes(q.id) ? say(q, '_list') : text);

function openCard(ctx, q, top, stand) {
  const def = QUEST_BY_ID[q.id], row = def.card && ROWS[def.card], here = top === def.win;
  /* the row brings its pages; its words, its Got It and its one-press start stay behind */
  const led = row ? stand(ctx, { ...row, ...base(q, here), id: row.id, plain: def.first, start: undefined, stays: undefined, gotIt: undefined, hooks: row.hooks, ...(['hunted', 'returned'].includes(def.done.fact) ? { ring: { hunt: def.done.arg } } : {}) }) : null;
  if (led && led.page) return led;
  if (q.id === 'imbue' && leechHeld(ctx.character)) {
    const inv = top === 'inventory';
    return !top || inv ? { ...base(q), part: 'wear', win: inv ? top : undefined, near: inv, rings: inv ? WEAR : wayTo(ctx, 'inventory', q.id) } : top === def.win ? { ...base(q), part: 'shut', win: top, near: false, rings: shutRing(ctx, top) } : null;
  }
  const leader = ['returned', 'again'].includes(def.done.fact) ? leaderOf(ctx) : '';
  if (leader) return top && !here ? null : { ...ledCard(q, leader), win: here ? top : undefined };
  /* the player is busy in another window: the next quest waits until it is shut (reviewed 2026-12-28: a card over an open chest told them to close it) */
  if (def.first && SC.shuts === top && top && SC.id !== q.id) return null;   // the Claim just pressed is about to shut this window: a ring on its X sent a press through to the town behind (an outside checker, 2026-12-31)
  if (top && !here && (!(ALSO_IN[q.id] || []).includes(top) || (top === 'hunts' && uiIron(ctx.doc) && !phoneLook(ctx.doc)))) {   // (the World's Hunts has no task board in it)
    /* ...but a step just paid in its own window leaves that window open: the next step rings its X, so the tutorial never goes quiet */
    const was = def.first && FIRST_STEPS[FIRST_STEPS.indexOf(def) - 1];
    /* ...and so does any other window of the tutorial's own, opened by a stray press on the town (the same check: Hunts stood open at Tamsin's step with no card and no ring) */
    return was && (was.win === top || (ALSO_IN[was.id] || []).includes(top) || (uiIron(ctx.doc) && FIRST_STEPS.some((s) => s.win === top))) ? { ...base(q), id: 'quest_' + q.id, part: 'shut', text: t('quests.shut'), win: top, near: false, rings: shutRing(ctx, top) } : null;
  }
  /* on today's phone sheets a row's own way was made for them (Character's Talents tab, the Jobs list) */
  if (row && led && !uiIron(ctx.doc) && !(here && (q.id === 'talents' || q.id === 'tower' || q.id === 'meal'))) return { ...led, ...base(q, here), text: here || q.id === 'talents' ? olderText(q, base(q, here).text) : base(q).text, id: row.id, part: here ? 'in' : top === coachWindow(led) ? 'way' : undefined };
  /* the hero on screen has two already (a healer starts with three): the way starts at one who has not */
  const short = q.id === 'bar' && !here && (barAbilities(ctx.character) || []).length > 1 ? ctx.peers().find((p) => (barAbilities(p) || []).length < 2) : null;
  if (short) return { ...base(q), part: 'hero', text: t('quests.one_bar_hero', { name: nameOf(short) || '' }), rings: tabOfHero(short) };
  /* the hero on screen has no Talent Point and another has: Auto-Allocate would do nothing (reviewed 2026-12-29: a notice had switched the hero, and the ring stood on a dead button) */
  const rich = q.id === 'talents' && !spare(ctx.character) ? ctx.peers().find((p) => p.slot !== ctx.character.slot && spare(p) > 0) : null;
  if (rich) return { ...base(q, here), part: 'hero', win: here ? top : undefined, near: here, text: t('quests.one_talents_hero', { name: nameOf(rich) || '' }), rings: tabOfHero(rich) };
  let way = here && !def.first && !INSIDE[q.id] && !row && q.id !== 'eat' ? [] : here ? INSIDE[q.id === 'eat' ? 'again' : q.id] || (led && led.rings) || undefined : wayTo(ctx, def.win, q.id);
  const words = base(q, here);
  if (here && !uiIron(ctx.doc)) words.text = olderText(q, words.text);
  /* an ability picked and not saved: when it is used is the choice the step is about, where it has one (./windows/action-iron/when.js draws the two) */
  if (here && q.id === 'bar') { const picked = ctx.doc.querySelector('.cfa-foot [data-x="save"]:not([disabled])') && ctx.doc.querySelector(inWin(CFG, '[data-x="pick"][data-type="ability"][aria-selected="true"]:not(.is-locked)')), ability = picked && (ABILITIES[picked.getAttribute('data-id')] || {}).n; if (ability) words.text = say(q, ctx.doc.querySelector('.cfa-way') ? '_when' : '_save', { ability }); }
  /* never the ability already on the bar (reviewed 2026-12-28: on a phone it is the only row in sight, and a second copy shares its cooldown) */
  /* the weapon's own interrupt first: the boss before this step taught it */
  if (here && q.id === 'bar' && ownStop(ctx.character) && !(barAbilities(ctx.character) || []).includes(ownStop(ctx.character))) way = way.flatMap((r) => (r.includes('[data-x="pick"]') && r.includes('[aria-selected="false"]') ? [r + '[data-id="' + ownStop(ctx.character) + '"]', r] : [r]));
  if (here && q.id === 'bar') way = way.map((r) => (r.includes('[aria-selected="false"]:not(.is-held)') ? r + (barAbilities(ctx.character) || []).map((a) => ':not([data-id="' + a + '"])').join('') : r));
  /* a party back from a long hunt is past the Rat King: the board's own first task (reviewed 2026-12-28) */
  if (here && q.id === 'task' && ctx.peers().some((p) => (levelOf(p) || { level: 0 }).level > SEWER_TOP)) way = [inWin('tally', '[data-hs-act="take"]:not([disabled])')].concat(way || []);
  /* its View opens the window at once, so what a quest is for is said there too, before the press (played 2026-12-30: only the press was ever read) */
  if (here && !def.first && !def.visit && q.id !== 'rare') words.text = say(q, '') + (uiIron(ctx.doc) && !phoneLook(ctx.doc) ? ' ' + say(q, '_in') : '');   // an older Work opens on the amount (windows/first-batch.js)
  if (here && (q.id === 'again' || q.id === 'eat') && !onScreen(ctx.doc, INSIDE.again[1]) && onScreen(ctx.doc, STOP)) words.text = t(cooking(ctx) ? 'quests.one_again_meal' : 'quests.one_again_work', { stop: (ctx.doc.querySelector(STOP) || { textContent: '' }).textContent.trim() });
  /* the ring on Move to Storage under "Press Start Cooking", which was grey: another hero had been picked first (played 2026-12-31) */
  if (here && def.win === 'skills-trade' && (([].concat(way || [])).find((r) => onScreen(ctx.doc, r)) || '').includes('tjob-fetch')) words.text = t('quests.one_work_held');
  /* "Press Start Cooking" over another job's order: the job is picked first (a fresh player, 2026-12-31: 9 Roast Rat under "your first 20 meals") */
  const pick = here && def.win === 'skills-trade' ? ([].concat(way || [])).find((r) => onScreen(ctx.doc, r)) : null, job1 = pick && pick.includes('.wk-job[') && ctx.doc.querySelector(pick + ' .wk-job-name');
  if (job1) words.text = t('quests.one_work_pick', { job: job1.textContent.trim() });
  if (!here && q.id === 'talents' && q.done) { PLACED.add(ctx.account || ctx.character); words.text = say(q, '_placed'); }
  const job = here ? workWay(ctx, q) : null;
  if (job) { way = job.rings; words.text = t(job.text); }
  /* the panel that holds the button is open already: the press that opened it would shut it (reviewed 2026-12-29) */
  if (here && q.id === 'talents') words.text = say(q, ctx.doc.querySelector(TREES.at(-1)) ? '_in' : '_follow', { name: nameOf(ctx.character) || '' });
  if (here && q.id === 'meal' && ctx.peers().map(openJobOf).some((j) => !!j && j.trade === 'cooking')) return { ...words, id: row.id, part: 'in', text: t('quests.one_meal_on'), win: def.win, near: true, rings: [] };
  /* the shrimp is one hero's: with another shown, that hero is picked first (reviewed 2026-12-31) */
  if (here && q.id === 'meal') {
    const crew = ctx.doc.querySelector(inWin('skills-trade', '.wk-cw[aria-pressed="true"]')), all = ctx.peers(), shown = (crew && all.find((p) => String(p.slot) === crew.getAttribute('data-slot'))) || ctx.character, cook = cookOf(shown, all);
    if (cook) return { ...words, id: row.id, part: 'hero', win: top, near: true, text: t('quests.one_meal_hero', { name: nameOf(cook) || '' }), rings: [inWin('skills-trade', '.wk-cw[data-slot="' + cook.slot + '"]'), ...tabOfHero(cook)] };
  }
  if (here && q.id === 'imbue' && ctx.peers().map(openJobOf).some((j) => !!j && j.recipe === LEECH)) way = [];   // it is being made: no second hero is sent for one
  if (!here && (def.first || def.visit) && way && (!def.card || q.id === 'task')) words.text += viaOf(ctx, def.win);
  return { ...(led || {}), ...words, id: row ? row.id : 'quest_' + q.id, part: here ? 'in' : undefined, win: def.win, near: here && !!row, rings: way };
}

/* THE LESSON HUNT IS ABOUT TWO MINUTES (reviewed 2026-12-29: at five, four players in seven rounds were bored and one quit, and the Rat King walked up as the
   card called the party home), or as long as the first Rat King takes. Its session starts as the party enters */
const LESSON_MS = 110000;
const LEAVE = ['[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]:not([disabled])', '[data-hs-act="leave"]:not([disabled])'];
/* with a boss in front of the party the way home waits for it (played 2026-12-29: the card went back to "about 5 minutes" at the Rat King) */
const bossUp = (h) => [...h.units.values()].some((u) => u.boss && u.alive && u.hp < u.hpMax);
/* his fight still on the screen counts too: the server knows he fell some seconds before he is seen to, and the card, folded to its title, rang Leave Hunt (First Steps with a Tank, 2026-12-31) */
const inBossFight = (cs, h) => bossUp(h) || bossFought(cs);
function lessonOver(cs, h) {
  return beatKing(cs) || (!!h.huntFromMs && (serverNowOf(cs) ?? Date.now()) - h.huntFromMs > LESSON_MS);
}

/* ONE QUEST LEADS AFTER THE TUTORIAL (reviewed 2026-12-29, round 11: back from the first long hunt on a phone, nothing said what to do next): the first Rare, once
   the party has found one. A hunt that has run for hours, or that the party has outgrown, is called home for it */
const LONG_MS = 2 * 3600000;
function rareLeads(ctx, quests, o) {
  if (quests.step || o.followed || !o.tips || !FIRST_STEPS.every((s) => quests.claimed.has(s.id))) return null;
  const q = quests.open.find((x) => x.id === 'rare');
  return q && (q.done || unopenedOf(ctx.character).length || freePiecesOf(ctx.character).length) ? q : null;
}
/* the Rare is open and in hand while the hunt runs, as the first Rat King's is: it is put on there, with no walk home (Tyler 2026-12-30, "shouldn't we just make that the
   first Rare drop"; his card has its own Equip, so this leads whoever closed it). On its way to the hero it leads no more */
const inHand = (ctx) => (uiIron(ctx.doc) && !phoneLook(ctx.doc) ? freePiecesOf(ctx.character).find((p) => p.rarity === 'rare' && ctx.peers().some((cs) => cs.slot === p.foundBy && !wearBlock(cs, p.base, p.slot, p.id))) : null) || null;
function handCard(ctx, q, top, p) {
  const here = top === 'inventory', it = '[data-hs-act="piece-open"][data-piece="' + p.id + '"]';
  if (top && !here) return null;
  return { ...base(q), id: 'quest_in_hand', text: t(here ? 'quests.rare_hand_in' : 'quests.rare_hand'), part: here ? 'in' : undefined, win: here ? top : undefined, near: here, rings: here
    ? [inWin(top, ':has(' + it + '.is-cur) .iv-item :is([data-hs-act="it-equip"], [data-hs-act="primary"]).hw-primary:not([disabled])'), inWin(top, it), inWin(top, '[data-cat="rares"][aria-selected="false"]')] : wayTo(ctx, 'inventory', q.id) };
}
/* ...or armor for a slot a hero has empty: a hunt puts nothing on by itself, and heroes came back from 9 hours with bare heads and legs and 20 helmets in the bag
   (reviewed 2026-12-29, rounds 10 to 12). The same way home and the same row; it pays nothing of its own, so it shows no reward */
const ARMOR = Object.freeze(['helmet', 'body', 'pants', 'boots', 'gloves', 'belt', 'cape']);
function bareLeads(ctx, quests, o) {
  if (quests.step || o.followed || !o.tips || !quests.open.some((x) => x.id === 'rare') || !FIRST_STEPS.every((s) => quests.claimed.has(s.id))) return null;
  const bare = ctx.peers().some((p) => equipmentOf(p) && upgradeOf(p, {}).picks.some((k) => !k.replaces && ARMOR.includes(k.slot) && !huntPendingSlots(p).includes(k.slot)));   // one on its way needs no walk home
  return bare ? { ...quests.open.find((x) => x.id === 'rare'), done: false, gives: null, bare: true } : null;
}
/* the Talent Points `p` has to spend by hand: 0 where they go by themselves, null where they are not known */
const spare = (p) => { const tl = talentsOf(p); return !tl ? null : tl.auto ? 0 : pointsLeft(tl, tl.hand).road; };
/* called home for Talent Points that had all been placed (played 2026-12-31) */
const placed = (ctx) => ctx.peers().every((p) => spare(p) === 0);
const callsHome = (ctx, h) => !seatedWithFriend(ctx.character) && !inBossFight(ctx.character, h) && ((!!h.huntFromMs && (serverNowOf(ctx.character) ?? Date.now()) - h.huntFromMs > LONG_MS)
  || (h.huntId === SEWER && ctx.peers().every((p) => (levelOf(p) || { level: 0 }).level > SEWER_TOP)));

/** Does the step of First Steps now on wait only for its Claim in town, past the first hunt (whose report leads by ./iron-steps.js)? Seals still shut come first: the ring sent
    a player home past ten of them (played 2026-12-30, ten hours away in the middle of The Sewer). */
export const questWaits = (ctx, quests, tips) => !!tips && !!quests && quests.step > 1 && !!quests.open[0]?.done && !isFirst(ctx.character) && !unopenedOf(ctx.character).length;

/* a step looked at after Skip Tutorial is a quest like any other: no step number, no second Skip */
/* A friend or a clan is the account's, and no hero's answer comes with either: the friend was in the list and the card still asked for one (played with two accounts 2026-12-30).
   Once one is there the hero is read again, once, and the Claim comes. */
const TOLD = { friend: (s) => !!s.friends && s.friends.friends().length > 0, clan: (s) => !!s.chat && s.chat.shows('clan') }, HEARD = new WeakMap();
function hear(ctx, quests) {
  const cs = ctx.character, s = ctx.account && ctx.account.social, q = s ? quests.open.find((x) => !x.done && TOLD[x.id] && TOLD[x.id](s) && !(HEARD.get(cs) || []).includes(x.id)) : null;
  if (!q || typeof cs.load !== 'function') return;
  HEARD.set(cs, (HEARD.get(cs) || []).concat(q.id));
  Promise.resolve(cs.load()).catch(() => {});
}

/** The places to see whose window stands open now, onto `seen`: with First Steps done too, where no quest leads (a fresh player, 2026-12-31: the Bestiary opened from the Book, and its quest went on asking). */
export function sawPlaces(ctx, quests, seen) {
  const at = topOf(ctx.wm);
  for (const { id, done } of quests.open) { const { win, tab } = QUEST_BY_ID[id]; if (seenFirst(id) && done && (at === win || (ALSO_IN[id] || []).includes(at)) && (!tab || ctx.doc.querySelector(inWin(win, '[data-tab="' + (tab === 'bestiary' && !uiIron(ctx.doc) ? 'grounds' : tab) + '"][aria-selected="true"]')))) seen.add(id); }
}

export function questCard(ctx, quests, o, usual) {
  hear(ctx, quests);
  const card = cardNow(ctx, quests, o, usual);
  /* a place the player opened without the quest's View counts too (reviewed 2026-12-29: the Bestiary had been read, and the quest paid nothing) */
  if (o.seen) sawPlaces(ctx, quests, o.seen);
  if (card && card.claim && o.seen && seenFirst(card.quest.id)) o.seen.add(card.quest.id);   // seen: the lists offer its Claim from now on
  return card && card.quest && !quests.step ? { ...card, step: false } : card;
}

/* THE FIRST BOSS TEACHES THE INTERRUPT WITH ABILITIES THE PARTY HAS (Tyler 2026-12-25: "teach the interrupt mechanic on the boss"; an outside checker, 2026-12-31: the card
   never said which ability it was, or what to do about it). The hero on screen first, then the party; `own`, the one its weapon can add, is what the next step points at */
const stops = (cs) => (barAbilities(cs) || []).find((id) => ABILITIES[id] && ABILITIES[id].interrupts === true && (ABILITIES[id].unlock || 0) <= (levelOf(cs) || { level: 1 }).level) || null;
const ownStop = (cs) => { const s = settingsOf(cs), row = s && WEAPON_LESSONS[s.discipline]; return row ? row.stop : null; };
function bossSays(ctx) {
  const cs = ctx.character, name = nameOf(cs) || '', mine = stops(cs), own = ownStop(cs), of = (id) => abilityName(id);
  if (mine) return t('quests.watch_boss_own', { name, ability: of(mine) });
  const who = ctx.peers().find((p) => p !== cs && stops(p));
  if (!own) return t('quests.watch');
  return who ? t('quests.watch_boss', { who: nameOf(who) || '', ability: of(stops(who)), name, own: of(own) }) : t('quests.watch_boss_none', { name, own: of(own) });
}

function cardNow(ctx, quests, o, usual) {
  const cs = ctx.character, h = huntOf(cs), ago = h ? endedAgo(cs, h) : 0, out = !!h && !h.ended, lead = rareLeads(ctx, quests, o), q = currentQuest(quests, o.followed || null) || lead;
  const ends = bossEnding(cs, Date.now());
  if (ends) return null;   // a boss just beaten holds the screen: his card has its own View Report, and the report leads on
  if (quests.step === 1 && !(q && q.done)) {
    /* the party is made and a friend leads it: the first hunt is the friend's to start (with heroes still to recruit, the card leads to them) */
    const leader = !out && q && ctx.peers().length > 1 ? leaderOf(ctx) : '';
    if (leader) return topOf(ctx.wm) ? null : ledCard(q, leader);
    /* another ground was picked first: the cards ran there as if it were the cellar, then fell silent (reviewed 2026-12-31). Back in town a hunt on record has done the step, and
       without one the card leads to the cellar */
    const astray = out && !!q && o.tips && h.huntId !== q.id && !seatedWithFriend(cs);
    if (astray) return topOf(ctx.wm) ? null : { ...base(q), id: 'quest_home', title: t('quests.home_t'), text: t(bossUp(h) ? 'quests.home_boss' : phoneLook(ctx.doc) ? 'quests.astray_phone' : 'quests.astray'), rings: bossUp(h) ? [] : LEAVE };
    let c = usual();
    /* home from a hunt that didn't do the step (the lesson on weapons came up instead, and nothing named the cellar again: played 2026-12-31) */
    if (q && !out && h && o.tips && !(c && ['to_the_cellar', 'recruit_town', 'load_shot'].includes(c.id))) c = topOf(ctx.wm) && !uiIron(ctx.doc) ? null : ROWS.back_down;
    /* THE FIRST HUNT IS PICKED ON THE MAP (Tyler 2026-12-30: "why don't we choose the mill cellar from the map so they get a feel for that portion of the game"):
       Hunts, its place on the map, Start Hunt. A phone's list has no map and keeps the card's own Start */
    if (c && q && !out && (c.id === 'to_the_cellar' || c.id === 'back_down') && o.tips && uiIron(ctx.doc) && !phoneLook(ctx.doc)) {
      if (ctx.peers().some(firstPartyOf)) return { ...c, text: say(q, '_party'), go: t('coach.next_recruit_town'), skips: t('quests.skip') };
      const at = topOf(ctx.wm), here = at === 'hunts';
      const map = here && ctx.doc.querySelector(inWin('hunts', '.hmap-map')), other = here && ctx.doc.querySelector(inWin('hunts', '.hw-hunt[data-hunt][aria-selected="true"]:not([data-hunt="' + q.id + '"])')), ground = other && HUNT_INDEX[other.getAttribute('data-hunt')];
      return !at || here ? { ...base(q, here), ...(ground ? { text: say(q, '_other', { ground: ground.name }) } : map && !map.getClientRects().length ? { text: say(q, '_list') } : {}), part: here ? 'in' : undefined, win: here ? at : undefined, near: here, rings: here ? CELLAR_WAY : wayTo(ctx, 'hunts', q.id) } : null;
    }
    /* nothing said that heroes fight on their own, and an ability was tapped to use it (reviewed 2026-12-29) */
    if (!c && q && o.tips && out && h.huntId === FIRST_STEPS[0].id && !topOf(ctx.wm)) { const boss = bossFought(cs) && uiIron(ctx.doc) && !phoneLook(ctx.doc); return { ...base(q), id: boss ? 'quest_watch_boss' : 'quest_watch', ofBoss: boss, text: boss ? bossSays(ctx) : t('quests.watch'), rings: [] }; }   // ...nor that an attack can be stopped (Tyler, 2026-12-25: "teach the interrupt mechanic on the boss"; gone since the quests took the tutorial over)
    return c && { ...c, skips: t('quests.skip') };
  }
  const top = topOf(ctx.wm), def = q && QUEST_BY_ID[q.id];
  const hand = out && lead && q === lead && !q.done ? inHand(ctx) : null;
  if (hand) return handCard(ctx, q, top, hand) || usual();
  if (out && lead && q === lead) return !top && callsHome(ctx, h) ? { ...base(q), id: 'quest_home', text: t('quests.rare_back'), rings: LEAVE } : usual();
  if (out && !q && !top && callsHome(ctx, h) && bareLeads(ctx, quests, o)) return { ...base(bareLeads(ctx, quests, o)), id: 'quest_home', title: t('quests.armor_t'), text: t('quests.armor_back'), rings: LEAVE };
  if (out) {
    if (q && def.visit && q.id === o.followed) { if (q.done && (top === def.win || (!top && o.seen && o.seen.has(q.id)))) return claimCard(ctx, q, top); if (!top) return openCard(ctx, q, top, o.stand); }   // a place to see is seen from a hunt too
    /* the lesson hunt may start a step early, with the second ability still to pick or its Claim waiting in town: the way home comes all the same
       (reviewed 2026-12-29: a player on a phone stood in The Sewer with no goal and no end, and would have quit) */
    const lesson = !!q && h.huntId === SEWER && (q.id === 'sewer' || q.id === 'bar');
    if (!q || !def.first || top || !o.tips || (q.done && !lesson && inTownOnly(q, ctx.peers()))) return usual();
    if (q.done && !def.visit && !inTownOnly(q, ctx.peers())) return claimCard(ctx, q, top);   // the last step's, or one left unclaimed before a long absence (reviewed 2026-12-28)
    if (!lesson) return usual();
    /* the lesson hunt says how long it lasts from its first minute, then calls the party home */
    /* (with someone else's hero in the party it says so and rings nothing: the tutorial does not call them apart, reviewed 2026-12-28 and 29) */
    const over = (q.done && q.id === 'sewer') || lessonOver(cs, h), boss = over && inBossFight(cs, h), friend = over && seatedWithFriend(cs);
    if (!over && !q.done && q.id === 'bar') return openCard(ctx, q, top, o.stand);
    return over ? { ...base(q), id: 'quest_home', title: t('quests.home_t'), text: t(boss ? 'quests.home_boss' : friend ? 'quests.home_friend' : placed(ctx) ? (phoneLook(ctx.doc) ? 'quests.home_phone_placed' : 'quests.home_placed') : phoneLook(ctx.doc) ? 'quests.home_phone' : 'quests.home'), rings: friend || boss ? [] : LEAVE } : { ...base(q), id: 'quest_out', title: q.done ? t('quests.complete') : say(q, '_t'), text: t('quests.out'), rings: [] };
  }
  /* a step done on the hunt just told: its reward waits behind the report, so the card says so and rings Close (played 2026-12-30: back from The Sewer the gold press was Hunt Again) */
  if (top === REPORT && uiIron(ctx.doc) && questWaits(ctx, quests, o.tips)) return { ...shutFirst(ctx, q, top, 'quests.report_claim', [inWin(REPORT, '.rp-close')]), whole: false };
  /* the first report: put the helmets on, then home; the quests start there */
  if (top === REPORT && !uiIron(ctx.doc) && (quests.step === 1 || (def && def.first && q.done && o.tips))) return shutFirst(ctx, q, top, 'quests.shut', [inWin(REPORT, '[data-hs-close]')]);   // a phone's report covers the Claim
  /* a phone's report keeps its Equip row under the fold: the card stands beside the report and rings it (played 2026-12-29) */
  if (top === REPORT && lead && !lead.done && !uiIron(ctx.doc)) return { ...openCard(ctx, lead, top, o.stand), beside: true };
  if (top === REPORT && !q && !uiIron(ctx.doc)) { const bare = bareLeads(ctx, quests, o); if (bare) return { ...openCard(ctx, bare, top, o.stand), title: t('quests.armor_t'), beside: true }; }
  if (top === REPORT) return isFirst(cs) && o.tips && uiIron(ctx.doc) ? o.stand(ctx, { id: 'talent_point', title: '', text: '', anchor: 'talents', done: null, quest: { id: 'home' } }) : null;
  /* tips put away: only a quest followed from the list speaks */
  if (!q || (!o.tips && q.id !== o.followed)) return null;
  if (q.done && top && top !== def.win && !(ALSO_IN[q.id] || []).includes(top)) return null;   // never over another window: the Claim waits in the Tasks list too
  /* the older Book keeps its monsters under Hunting Grounds, one tab along */
  const tab = q.id === 'bestiary' && top === def.win && !uiIron(ctx.doc) ? tabOf('wiki', 'grounds') : null;
  if (tab && ctx.doc.querySelector(tab)) return { ...base(q, true), part: 'in', win: top, near: true, rings: [tab] };
  /* the hunt that did it just ended and its report is about to open: the Claim flashed up first, and pressed, it left the report with nothing lit (2026-12-30) */
  if (q.done && !top && uiIron(ctx.doc) && h && h.ended && !summaryClosedFor(cs, h.sessionId) && ago < REPORT_DUE_MS) return null;
  if (q.done && !(seenFirst(q.id) && top !== def.win && !(ALSO_IN[q.id] || []).includes(top) && !(o.seen && o.seen.has(q.id)))) return claimCard(ctx, q, top);
  return openCard(ctx, q, top, o.stand);
}

/* a piece that differs from hero to hero is one kind of thing: its pictures together, then "Gloves ×4" (reviewed 2026-12-28: a row of pictures with no word) */
const kindOf = (item) => { const { slot } = ITEMS[item] || {}; return slot && slot !== 'weapon' ? slot : item; };
function payHtml(list) {
  const n = list.reduce((sum, p) => sum + p.qty, 0), one = list.length === 1;
  return '<span class="hs-quest-pay" title="' + esc(list.map((p) => timesWords(p.item, p.qty)).join(', ')) + '">' + list.map((p) => itemIconHtml(null, p.item)).join('')
    + '<span>' + esc(one ? itemNameFor(list[0].item, 1) : t('details.slot_' + kindOf(list[0].item))) + '</span>' + (n > 1 ? '<b>×' + esc(whole(n)) + '</b>' : '') + '</span>';
}
const paysHtml = (pays) => [...new Set(pays.map((p) => kindOf(p.item)))].map((k) => payHtml(pays.filter((p) => kindOf(p.item) === k))).join('');

export const questTitle = (id) => t('quests.one_' + id + '_t');

export function questFootHtml(card) {
  const q = card.quest;
  if (!q || !q.gives) return '';
  const first = card.step !== false && QUEST_BY_ID[q.id].first, last = card.claim && q.id === FIRST_STEPS[FIRST_STEPS.length - 1].id;
  /* inside its window the quest is the next press, not its reward again */
  return (card.part === 'in' || ['quest_home', 'quest_out', 'quest_watch', 'quest_watch_boss'].includes(card.id) ? '' : '<span class="hs-quest-pays"><i>' + esc(t('quests.reward')) + '</i>' + paysHtml(paysOf(q)) + '</span>')
    /* Skip Tutorial comes before the step's number: the next card stands where this one stood, and after three Claims its Skip lay on the very spot of Claim, so a second
       click ended the whole tutorial (played with a Bow, 2026-12-31). The number is what takes that spot */
    + '<span class="hs-coach-foot">' + (first && !last ? '<button type="button" class="hs-coach-off" data-hs-act="quest-skip" title="' + esc(t('quests.skip_tip')) + '">' + esc(t('quests.skip')) + '</button>' : '')
    + (first ? '<small class="hs-quest-step">' + esc(t('quests.step_of', { n: FIRST_STEPS.findIndex((r) => r.id === q.id) + 1, of: FIRST_STEPS.length })) + '</small>' : '')
    + (card.claim ? '<button type="button" class="hs-coach-got hs-coach-claim" data-hs-act="quest-claim" data-quest="' + esc(q.id) + '">' + esc(t('quests.claim')) + '</button>' : '') + '</span>';
}

/* the reward rises from its Claim for a moment (reviewed 2026-12-29: eight Claims, and nothing on the screen said anything had been paid) */
const PAID_MS = 2300;
/** ...with where it went: a hunting hero's pay waits in Storage, so the food on its bar does not rise (a fresh player, 2026-12-31: "149 left" before and after 100 more). */
export const paidHtml = (q, heroes) => paysHtml(paysOf(q)) + (heroes.some((h) => { const hunt = huntOf(h); return hunt && !hunt.ended && q.gives.some((g) => g.slot === h.slot); }) ? '<small>' + esc(t('hud.ir_stored')) + '</small>' : '');
/** Where it rises from: the Claim, but under the card while that lies along the top of a window, for the next card's words and its Skip Tutorial stand there at once (played 2026-12-31).
    PAID_RISE is how far it has risen before it fades (shell.css hs-quest-paid). */
const PAID_RISE = 44;
/** A phone's card sits low in town, with the next one's words where Claim was: there it starts above the card (`low`, the card's box). */
export const paidTop = (from, strip, low = null) => Math.round(Math.max(48, strip ? strip.bottom + PAID_RISE : low ? low.top - PAID_RISE : from.top));
function showPaid(doc, from, q, heroes, strip, low) {
  const el = doc.createElement('div');
  el.className = 'hs-quest-paid'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = paidHtml(q, heroes);
  doc.body.appendChild(el);
  const wide = doc.documentElement.clientWidth, x = Math.max(8, Math.min(wide - el.offsetWidth - 8, from.left + from.width / 2 - el.offsetWidth / 2));
  el.style.setProperty('left', Math.round(x) + 'px'); el.style.setProperty('top', paidTop(from, strip, low) + 'px');
  setTimeout(() => el.remove(), PAID_MS);
}

/* the claim, then what it paid goes on where it is better than what is worn (reviewed 2026-12-28: four heroes dressed by hand after each reward) */
export async function sendClaim(ctx, sc, repaint, id, btn = null, slot = ctx.character.slot) {
  /* in the Quests window over the list: at the press it lay on the next Claim (review 2026-12-31) */
  const at = btn ? btn.getBoundingClientRect() : null, list = btn && btn.closest('.hq-list'), from = at && { left: at.left, width: at.width, top: list ? list.getBoundingClientRect().top - 48 : at.top };
  const inWindow = btn && btn.closest('.hs-win .hs-pointer'), strip = inWindow ? inWindow.getBoundingClientRect() : null, card = btn && !strip && phoneLook(ctx.doc) ? btn.closest('.hs-pointer') : null, low = card ? card.getBoundingClientRect() : null;
  sc.id = id;
  const quests = questsOf(ctx.character, ctx.peers()), found = quests && quests.open.find((x) => x.id === id), q = found && takenAs(found, slot), gives = q ? q.gives : [];
  const r = await runIntent(sc, repaint, () => claimQuest(ctx.account, ctx.peers().find((p) => p.slot === slot) || ctx.character, id), t('quests.claiming'), () => '', ctx.character);
  if (r.ok && q && from) showPaid(ctx.doc, from, q, ctx.peers(), strip, low);
  if (r.ok) for (const cs of ctx.peers()) {
    const h = huntOf(cs), mine = new Set(gives.filter((g) => g.slot === cs.slot).map((g) => g.item));
    if (!mine.size || (h && !h.ended)) continue;
    const ops = Object.fromEntries(Object.entries(upgradeOf(cs).ops || {}).filter(([, item]) => mine.has(item)));
    if (Object.keys(ops).length) await equipUpgrades(cs, { pending: false, msg: '' }, repaint, { ops, wear: [] }, ctx.account);
  }
  return r;
}

/** The window a step's Claim shuts: its own, once the next step is about another (played 2026-12-30: five times the only thing to do was to close a window by hand). Pure. */
export function shutsAfter(id) {
  const [q, next] = FIRST_STEPS.slice(FIRST_STEPS.findIndex((s) => s.id === id));   // any other quest: the last step alone, with no next
  return next && next.win !== q.win ? q.win : null;
}

/* THE LAST STEP'S CLAIM IS THE END OF THE TUTORIAL: over the World it is a window of its own (./windows/first-steps-done.js), fetched as that step begins. The card stands for it
   while it is on its way, if it is lost, and once it was put away for later */
const LAST = FIRST_STEPS[FIRST_STEPS.length - 1].id, STAMP = new URL(import.meta.url).search;
const FINALE = bodyLoader(new URL('./windows/first-steps-done.js', import.meta.url).href + STAMP, 'controls.loading', lazySheet(new URL('../styles/first-steps-done.css', import.meta.url).href + STAMP, 'first-steps-done'), false);
let later = false;
/** The quest card to draw, `card`, or null while the end of the tutorial stands in its place. */
export function withFinale(ctx, quests, card) {
  const last = !later && quests.step === FIRST_STEPS.length;
  if (last && !FINALE.body) FINALE.load();
  if (!FINALE.body) return card;
  if (!last || !card || card.id !== 'quest_claim_' + LAST || topOf(ctx.wm) || bossEnding(ctx.character, Date.now())) { if (!SC.pending) FINALE.body.closeFinale(); return card; }
  FINALE.body.openFinale(ctx, { pays: paysHtml(paysOf(card.quest)), later() { later = true; }, view: () => ctx.wm.open('quests'),
    claim: (btn) => sendClaim(ctx, SC, () => {}, LAST, btn).then((r) => ({ ok: r.ok, msg: SC.msg })) });
  return null;
}

export function actQuest(ctx, action, ev) {
  if (action !== 'quest-claim') return false;
  if (ev.type !== 'click') return true;
  const b = ev.target && ev.target.closest ? ev.target.closest('[data-quest]') : null;
  if (b && !SC.pending) { const id = b.getAttribute('data-quest'), at = shutsAfter(id); SC.shuts = at; sendClaim(ctx, SC, () => {}, id, b).then((r) => { SC.shuts = null; if (r.ok && at && topOf(ctx.wm) === at) ctx.wm.close(at); }, (e) => { SC.shuts = null; throw e; }); }
  return true;
}
