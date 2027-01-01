// ════════════════════════════════════════════════════════════════════════
// src/session/quest-sections.js — AN ACCOUNT'S QUESTS AS THE SERVER HOLDS THEM (the `quests` section, 3592-account-quests.sql and 3692-quests-for-all.sql).
//
//   questsOf(cs)          { claimed: Set of ids, led, step: the step of First Steps it is on (1 up) or 0, open: [{ id, done, past, gives: [{ slot, item, qty, pick? }] }] }, or null:
//                         an account that has been paid them all. `led` false: one older than the quests, with the optional ones and no First Steps; what it did long ago is
//                         claimed at once, a place to see too once it is OPEN_ANYWAY Levels `past` it. While First Steps lasts `open` is that one step; done or skipped
//                         (SKIP_STEPS) it is every quest on offer. With the open heroes `heroes`: as the one furthest along holds them
//   ledBy(quests)         do First Steps lead this account: no card, ring or closed window comes to one they don't, unless it presses View
//   stepShuts(heroes)     (window id) => the quest that opens it while it is still shut, else null; or null for an account no quest holds anything from
//                         (./path-sections.js)
//   laterParts(heroes)    the parts of the HUD First Steps has not reached (HUD_FROM), 'more' under Level 10, and 'home' while the House waits for its quest
//   currentQuest(quests, followed)   the quest on the card: the one followed from the list, else the step. No other quest leads unasked
//   listedQuests(quests, followed)   the Tasks list's: the finished ones, then the next three to do
//   owedOf(cs)            what finished quests still owe this hero
//   paysOf(q)             what it pays, one line an item; of a choice, each thing it can be once
//   choicesOf(q, heroes)  the open heroes one of whom gets it, when it is one of several: [{ slot, item, cs }]; else []
//   takenAs(q, slot)      the quest as hero `slot` claims it: the other choices gone
// PURE. A quest this build does not know is left out. Nothing here gates or pays: hr_quest_claim judges the press.
// ════════════════════════════════════════════════════════════════════════
import { FIRST_STEPS, HUD_FROM, MORE_FROM_LEVEL, OPEN_ANYWAY, QUESTS, QUEST_BY_ID, SKIP_STEPS } from '../data/quests.js';
import { ITEMS } from '../data/items.js';
import { levelOf } from './character-sections.js';
import { groundsSeenOf } from './hunt-sections.js';
import { switchOn } from './player-switch.js';

const ITEM = /^[a-z0-9_]{1,64}$/;
const ORDER = Object.keys(QUEST_BY_ID);
const known = (id) => typeof id === 'string' && Object.hasOwn(QUEST_BY_ID, id);

/* quests are the account's, and each hero's record holds them as of its own last answer: the one furthest along speaks for all (reviewed 2026-12-29: a meal
   cooked by one hero left the card on another at "Cook one batch") */
const rawOf = (cs) => { const raw = cs && cs.record ? cs.read('quests') : null; return raw && typeof raw === 'object' && Array.isArray(raw.open) ? raw : null; };
const farOf = (raw) => (Array.isArray(raw.claimed) ? raw.claimed.length : 0) * 100 + raw.open.filter((q) => q && q.done === true).length;

const topLevel = (heroes) => Math.max(0, ...heroes.map((cs) => (levelOf(cs) || { level: 0 }).level));

export function questsOf(cs, heroes = null) {
  const own = rawOf(cs), raw = own && (heroes || []).map(rawOf).reduce((a, b) => (b && farOf(b) > farOf(a) ? b : a), own);
  if (!raw) return null;
  const led = raw.led !== false, level = led ? 0 : topLevel([cs, ...(heroes || [])]);
  const claimed = new Set((Array.isArray(raw.claimed) ? raw.claimed : []).filter(known)), at = !led || switchOn([cs], SKIP_STEPS) ? -1 : FIRST_STEPS.findIndex((q) => !claimed.has(q.id));
  const waits = ({ id, done }) => { const { after } = QUEST_BY_ID[id]; return at >= 0 ? id !== FIRST_STEPS[at].id : !!after && !claimed.has(after) && (led || done !== true); };
  const open = raw.open.filter((q) => q && known(q.id) && !waits(q)).map((q) => ({ id: q.id, done: q.done === true, past: !led && level >= QUEST_BY_ID[q.id].level + OPEN_ANYWAY,
    gives: (Array.isArray(q.gives) ? q.gives : []).filter((g) => g && ITEM.test(g.item) && Number.isInteger(g.slot) && Number.isSafeInteger(g.qty) && g.qty > 0)
      .map((g) => ({ slot: g.slot, item: g.item, qty: g.qty, ...(g.pick === true ? { pick: true } : {}) })) })).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));   // the list's own order: the server's says who is owed what (tests/_quest-kits.mjs)
  return { claimed, led, step: at + 1, open };
}

/** First Steps' own Talent Tree choice still to make: back from The Sewer, or on that step. A second hunt now has the server follow a Tree for the hero
    (3603-first-return.sql), so the report offers none (played 2026-12-31: Hunt Again, and the step was complete with Wildfire picked). */
export function treesWait(cs) {
  const quests = questsOf(cs), q = quests && quests.step ? quests.open[0] : null;
  return !!q && (q.id === 'sewer' ? q.done : q.id === 'talents' && !q.done);
}

export const ledBy = (quests) => !!quests && quests.led;

/* the Action Bar's and the dock's steps are still ahead and a hero has hunted past it: Level Ups and their cards come anyway, so what they name is on the screen (reviewed 2026-12-29:
   "Open Talents" with no Talents button) */
const strayed = (heroes, quests) => !!quests && quests.step > 0 && quests.step < HUD_FROM.dock && (heroes || []).some((cs) => [...groundsSeenOf(cs)].some((g) => g !== 'mill_cellar'));

export function stepShuts(heroes) {
  if (switchOn(heroes || [], SKIP_STEPS)) return null;
  const quests = (heroes || []).map((cs) => questsOf(cs, heroes)).find(Boolean);
  if (!ledBy(quests)) return null;
  const level = topLevel(heroes);
  /* never by the one followed: it would push another off the list, and shut its window again */
  const listed = new Set(quests.step ? FIRST_STEPS.slice(0, quests.step).map((q) => q.id) : listedQuests(quests).map((q) => q.id));
  const past = strayed(heroes, quests);
  return (id) => {
    if (past && id === 'talents') return null;
    const q = QUESTS.find((r) => r.opens.includes(id));
    return !q || listed.has(q.id) || quests.claimed.has(q.id) || (!quests.step && level >= q.level + OPEN_ANYWAY) ? null : q;
  };
}

export function laterParts(heroes) {
  const shut = stepShuts(heroes), quests = (shut && (heroes || []).map((cs) => questsOf(cs, heroes)).find(Boolean)) || null, step = strayed(heroes, quests) ? HUD_FROM.dock : quests ? quests.step : 0;
  return Object.keys(HUD_FROM).filter((k) => step && step < HUD_FROM[k]).concat(shut && !(heroes || []).some((cs) => (levelOf(cs) || { level: 0 }).level >= MORE_FROM_LEVEL) ? 'more' : [], shut && shut('house') ? 'home' : []);
}

/** Is a new party's first hunt still to come: its first quest is to pick the Mill Cellar on the Hunts map, so the window picks no ground for it (Tyler 2026-12-30). */
export function firstPickWaits(cs, heroes) {
  const quests = questsOf(cs, heroes);
  return !!quests && quests.step === 1 && !quests.open.some((q) => q.done) && !(heroes || []).some((p) => { const seen = groundsSeenOf(p); return !!seen && seen.size > 0; });
}

/* a reward named by its kind, and the slot it goes on */
const KIND_SLOT = Object.freeze({ gloves: 'gloves', belt: 'belt', first_boots: 'boots', fine_body: 'body' });
/** The slots First Steps still fill for every hero of the account, for nothing. */
export function slotsToCome(heroes) {
  const quests = (heroes || []).map((cs) => questsOf(cs, heroes)).find(Boolean);
  return new Set(!quests || !quests.step ? [] : FIRST_STEPS.slice(quests.step - 1).flatMap((q) => q.pays).filter(([who]) => who === 'each').map(([, what]) => KIND_SLOT[what] || (ITEMS[what] || {}).slot).filter(Boolean));
}

export function currentQuest(quests, followed = null) {
  if (!quests) return null;
  return quests.open.find((q) => q.id === followed) || (quests.step ? quests.open[0] || null : null);
}

/** The finished quests whose reward waits to be claimed once First Steps are over, by id. A place to see counts only once it was opened, which its own list knows. */
export function rewardsReady(cs) {
  const quests = questsOf(cs), been = (cs.record && cs.record.residue && cs.record.residue.placesSeen) || [];   // "1 Reward Ready" over two Claims (a fresh player, 2026-12-31)
  return quests && !quests.step ? quests.open.filter((q) => q.done && (q.past || !QUEST_BY_ID[q.id].visit || been.includes(q.id))).map((q) => q.id) : [];
}

/** Is a press on the Depth Limit already chosen still sent? While Measured Depth is open: it counts a limit the player set, never the one a hero starts with
    (played 2026-12-30: the ring stood on Depth 25, and its press did nothing). */
export const keepsLimit = (cs) => ((questsOf(cs) || {}).open || []).some((q) => q.id === 'risk' && !q.done);

const TO_DO_SHOWN = 3;   // quests to do listed at once: the next follow as these are finished, so a long absence never leaves a wall of them
export function listedQuests(quests, followed = null) {
  if (!quests) return [];
  /* the rewards to claim first, a place to see after them (an iron weapon to choose stood third, played 2026-12-30), then the followed one */
  const at = (q) => (q.done ? +!!QUEST_BY_ID[q.id].visit : q.id === followed ? 2 : 3);
  return [...quests.open].sort((a, b) => at(a) - at(b)).slice(0, quests.open.filter((q) => q.done).length + TO_DO_SHOWN);
}

/** What finished quests still owe this hero, listed yet or not: the Shop never sells a piece a Claim gives (./../shell/next-buy.js). A reward one hero of four is picked for is
    owed to none of them yet: four Level 16 heroes kept their practice weapons past Buy and Equip All (played 2026-12-30). [{ id, qty }] */
export function owedOf(cs) {
  const raw = cs && cs.record ? cs.read('quests') : null, open = raw && Array.isArray(raw.open) ? raw.open : [];
  return open.filter((q) => q && q.done === true && Array.isArray(q.gives)).flatMap((q) => q.gives.filter((g) => g && g.slot === cs.slot && g.qty > 0 && !g.pick).map((g) => ({ id: g.item, qty: g.qty })));
}

/** What a quest pays, one line an item: [{ item, qty }], four heroes' rings as one line of 4. */
export function paysOf(q) {
  const by = new Map();
  for (const g of q.gives) by.set(g.item, g.pick ? g.qty : (by.get(g.item) || 0) + g.qty);
  return Array.from(by, ([item, qty]) => ({ item, qty }));
}

export function choicesOf(q, heroes) {
  const of = q.gives.filter((g) => g.pick);
  /* one hero open of four is still a choice: Claim All gave the weapon to whoever stood in town (played 2026-12-30) */
  return of.length > 1 ? of.map((g) => ({ slot: g.slot, item: g.item, cs: heroes.find((h) => h.slot === g.slot) })).filter((c) => c.cs) : [];
}
export const takenAs = (q, slot) => ({ ...q, gives: q.gives.filter((g) => !g.pick || g.slot === slot) });
