// ════════════════════════════════════════════════════════════════════════
// src/session/tutorial-sections.js — THE TUTORIAL CARD A CHARACTER IS ON.
//
// PURE. The card is read from what the server projects (Level XP, the open hunt, the hunts it has been in, the bar it
// shows, the bag and the hunt bag, the Blessings, the death log, the hunt analyzer's supplies, the worn set, the shared
// land, the house, Tamsin's tally, the party), never from a client counter, so it is the same after a reload, on another device, and
// while the browser was closed (CLAUDE.md §6). The rules live in src/data/hunt-tutorial.js currentCard; the words
// come from the same facts (cardFor), so "slot 4" is the slot that holds the food and "14 gp" the server's price.
//
// THE SHELL'S FACTS (the lane 1 / lane 2 interface, PRIORITY_BOARD "Tutorial polish walkthrough (2026-10-25)" §4):
// what only the shell knows or computes with its own rule, passed as pointerCardOf's second argument so a card and
// the button it points at use ONE function. Each is optional; absent = unknown, and the card that needs it is passed by.
//   read        string[] | Set   the card ids the player pressed Got it on or has read, on any hero of the account
//                                (src/session/account-coach.js, display state); absent = this client records no read yet
//   hid         string[] | Set   the cards a server fact finishes that the player pressed Got it on (residue `coach.hid`):
//                                passed by, so the next card shows (hunt-tutorial.js currentCard)
//   taught      string[] | Set   the cards another hero of the account moved past (account-coach.js taughtElsewhere): passed by
//                                the same way, so an account lesson is taught once (chapter 08 section 2.6)
//   roster      [{ slot }]       the heroes the account has made
// ════════════════════════════════════════════════════════════════════════
import { currentCard, cardFor, nextGoal } from '../data/hunt-tutorial.js';
import { gmOf, levelOf, deathLogOf } from './character-sections.js';
import { huntOf, serverNowOf, settingsOf, analyzerOf, staminaOf, groundsSeenOf } from './hunt-sections.js';
import { skillsOf, carriedOf, bagOf, bagCapOf, bankOf, equipmentOf, blessingsOf, goldOf, huntBlockOf } from './item-sections.js';
import { farmFieldOf } from './farm-sections.js';
import { homeOf } from './home-sections.js';
import { tallyOf } from './tally-sections.js';
import { partyMembershipOf } from './party-sections.js';
import { trainingOf } from './training-sections.js';
import { hallWorksOf } from './hall-works-sections.js';
import { ITEMS } from '../data/items.js';
import { shotArmOf } from '../data/hunt-roles.js';
import { towerOf } from './tower-sections.js';
import { flameOf } from './flame-sections.js';
import { recruitsOf } from './recruit-sections.js';
import { tradeJobsOf, tradesOf } from './trade-sections.js';
import { leftOf, talentsOf } from './talent-sections.js';
import { dangerOf } from './danger-sections.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ID = /^[a-z0-9_]{1,64}$/;
/* The "What next" line's hide (residue `coach.hid`): one key for the line, never its goal id (src/data/hunt-tutorial.js nextGoal: 'goal_' and its parts). */
const GOAL_HIDE = 'goal';
/** The key a Got it hides `card` under: the What next line's own for any goal it names, else the card's id. */
export const goalHideOf = (card) => (card && !card.done && /^goal(_|$)/.test(String(card.id)) ? GOAL_HIDE : card.id);
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const qtyMap = (rows) => (Array.isArray(rows) ? Object.fromEntries(rows.map((r) => [r.id, r.qty])) : null);
const tradeXpOf = (cs) => { const rows = tradesOf(cs); return rows.length ? Object.fromEntries(rows.map(([id, r]) => [id, r.xp])) : null; };

/* A slot as the coach reads it: the server's action, conditions and struck state ({ type, id, store, conditions,
   enabled, usable, count }), or null for an empty slot. */
const shownSlot = (s) => (s && !s.empty ? { type: s.action.type, id: s.action.id, store: s.action.store || null, conditions: s.conditions,
  enabled: s.enabled !== false, usable: s.usable !== false, count: Number.isInteger(s.count) ? s.count : null } : null);

/* The shell's facts, bounded: what the coach may read of them. */
function shellFacts(sh) {
  const o = isObj(sh) ? sh : {};
  const read = o.read instanceof Set ? o.read : Array.isArray(o.read) ? new Set(o.read) : null;
  const hid0 = o.hid instanceof Set ? o.hid : Array.isArray(o.hid) ? new Set(o.hid) : null;
  const taught = o.taught instanceof Set ? o.taught : Array.isArray(o.taught) ? new Set(o.taught) : null;
  const hid = hid0 || taught ? new Set([...(hid0 || []), ...(taught || [])]) : null;
  const roster = Array.isArray(o.roster) ? o.roster.slice(0, 8).filter((h) => isObj(h) && Number.isInteger(h.slot)).map((h) => ({ slot: h.slot })) : null;
  return {
    read: read ? new Set(Array.from(read).filter((id) => typeof id === 'string' && ID.test(id))) : null,
    hid: hid ? new Set(Array.from(hid).filter((id) => typeof id === 'string' && ID.test(id))) : null,
    roster,
    outfit: isObj(o.outfit) && Number.isInteger(o.outfit.pieces) && Number.isSafeInteger(o.outfit.total) ? { pieces: o.outfit.pieces, total: o.outfit.total } : null,
    /* the lesson this trip to town already had up (src/shell/coach-trips.js), or null */
    lesson: typeof o.lesson === 'string' && ID.test(o.lesson) ? o.lesson : null,
    /* the ground the Hunts window recommends this hero or its party (src/shell/hunt-list.js advisedHunt), or null */
    advised: typeof o.advised === 'string' && ID.test(o.advised) ? o.advised : null,
    /* which windows the Path shows the account now (path-sections.js pathShows), or null: a card whose window is hidden is passed by */
    shown: typeof o.shown === 'function' ? o.shown : null,
  };
}

/* The Blessings as the coach reads them: held, of (tiers), the free limit, the best protection (permille) and the
   price of each tier not held, all the server's (hr_blessing_view); null when it has not said. */
function blessFacts(cs) {
  const b = blessingsOf(cs);
  if (!b || !b.tiers.length) return null;
  return { held: b.tiers.filter((t) => t.held).length, of: b.tiers.length, freeUntil: b.freeUntil,
    best: Math.max(...b.tiers.map((t) => t.permille)), prices: b.tiers.filter((t) => !t.held).map((t) => t.price) };
}

/* The newest death, as the death popup reads it: Level XP lost and what a Blessing kept ({ level } or null). */
function deathFacts(cs) {
  /* the newest death a Blessing could cut: a run ground's end (the Tower spits you out, session-modes.js deathLossPm 0) is no death
     (QA pass 7: a Tower spit-out read "Next: Bless before Bold"); deathLogOf drops those rows at the parse (QA pass 8), the one place */
  const d = (deathLogOf(cs) || [])[0];
  if (!d) return null;
  return { xp: nat(d.xpLost.level) ?? 0, saved: d.saved ? { level: nat(d.saved.level) ?? 0 } : null };
}

/* The Tower's best floor while the server sends its section, else null (not offered). */
function towerFact(cs) {
  const tw = towerOf(cs);
  return tw ? tw.bestFloor : null;
}

/* The Great Hearth as the server holds it, and the Remains in this hero's bag its fire takes: { height, held }, or null with no section. */
function hearthFact(cs, bag) {
  const f = flameOf(cs);
  return f ? { height: f.height, held: (bag || []).reduce((n, r) => n + (Object.hasOwn(f.fuel, r.id) ? r.qty : 0), 0) } : null;
}

/* The recruit press the server offers this account (recruit-sections.js): { ready, count, level }, or null with none. */
function recruitFact(cs) {
  const o = recruitsOf(cs);
  return o ? { ready: o.ready, count: o.slots.length, level: o.level } : null;
}

/* The Roads as the coach reads them: { left }, or null while the server sends no `talents` section (the switch off). */
function talentFacts(cs) {
  const tl = talentsOf(cs);
  return tl ? { left: leftOf(tl) } : null;
}

/* The house's next tier to buy, the server's prices: { owned, next: { name, gold, items } | null }, or null. */
function homeFacts(cs) {
  const h = homeOf(cs);
  if (!h) return null;
  const next = h.tiers.find((t) => !t.owned && t.tier > h.tier) || null;
  return { owned: h.tier > 0 || h.tiers.some((t) => t.owned), next: next ? { name: next.name, gold: next.gold, items: next.items } : null };
}

/**
 * The facts currentCard judges, or null until the server has told the Level XP. `sh`: the shell's facts (above).
 * Exported for the walk-through tests, which build the facts from a real envelope.
 */
function jobFact(cs) {
  const s = tradeJobsOf(cs);
  if (!s) return null;
  if (!s.job) return false;
  const now = serverNowOf(cs);
  return { recipe: s.job.recipe, due: s.job.due || (Number.isFinite(now) && now >= s.job.endsAt) };
}
export function tutorialFactsOf(cs, sh) {
  const lv = levelOf(cs);
  if (!lv) return null;
  const h = huntOf(cs);
  const open = h && !h.ended ? h : null;
  const st = settingsOf(cs);
  const field = farmFieldOf(cs);
  const tally = tallyOf(cs);
  const party = partyMembershipOf(cs);
  const an = analyzerOf(cs);
  const stamina = staminaOf(cs);
  const bag = bagOf(cs);
  const bank = bankOf(cs);
  const eq = equipmentOf(cs);
  const ready = {};
  if (field) for (const p of field.plots.values()) if (p.ready) ready[p.crop] = (ready[p.crop] || 0) + 1;
  /* Where the server has seen this hero hunt (#58): hunt-sections.js groundsSeenOf, the Chronicle's answer too. */
  const visited = groundsSeenOf(cs);
  return {
    levelXp: lv.xp, charLevel: lv.level,
    tradeXp: tradeXpOf(cs),
    /* the hero's trade job: false when none, { recipe, due } when one is held (due: the server's word, or its own end passed on its clock), null unsent */
    job: jobFact(cs),
    huntId: open ? open.huntId : null,
    /* the Burning Tower's best floor while the server offers the Tower (its section, the burning_tower switch), else null */
    towerBest: towerFact(cs),
    hearth: hearthFact(cs, bag),
    visited,
    /* THE BAR: what the server SHOWS (the start kit's until one is stored) */
    slots: st ? st.slots.map(shownSlot) : null,
    role: st ? st.role : null,
    store: st ? st.store : null,
    carried: qtyMap(carriedOf(cs)), bag: qtyMap(bag), stacks: bag ? bag.length : null, bagCap: bagCapOf(cs),
    bankStacks: bank ? bank.length : null, bank: qtyMap(bank),
    ammo: eq ? eq.ammo || null : undefined,
    /* the worn weapon's own ammo kind (hunt-roles.js shotArmOf): bolts for a crossbow, arrows for a bow */
    arm: eq ? shotArmOf(ITEMS[eq.weapon]) : null,
    blessings: blessFacts(cs), death: deathFacts(cs),
    /* this hunt's supplies, as the analyzer counts them (none once it ended: the hunt the card speaks of is over) */
    supplies: an && !an.ended && open ? an.hero.supplies : null, huntMs: an && open ? an.sessionMs : null,
    /* `empty`: the field's open plots holding no crop (an extra plot past the cap is not open land) */
    landPlanted: field ? field.plots.size > 0 : null,
    land: field ? { ready, empty: Math.max(0, field.cap - Array.from(field.plots.values()).filter((p) => !p.extra && p.i < field.cap).length) } : null,
    home: homeFacts(cs), gold: goldOf(cs),
    staminaMs: stamina ? stamina.msLeft : null,
    /* `tasks`: the held rows by task, each the server's count and whether it is done. `paidTasks`: the tasks she paid in the last day. */
    tally: tally ? { held: tally.held.length, paid: tally.recent.length, weight: !!tally.weight, capped: tally.paidToday >= tally.perDay,
      tasks: Object.fromEntries(tally.held.map((h) => [h.task, { kills: h.kills, target: h.target, done: h.done }])),
      paidTasks: Array.from(new Set(tally.recent.map((p) => p.task))) } : null,
    /* THE RECRUIT PRESS (1053-recruits.sql, Tyler RD-Q6 a): the server's offer ({ ready, count, level }), or null when there is none */
    recruits: recruitFact(cs),
    inParty: !!party && party.seats.length >= 2,
    /* the highest Level on this hero's party, this hero's own at its Level (the server's), or null in no party: what the party can still enter */
    partyTop: party ? Math.max(lv.level, ...party.seats.filter((s) => s.seat !== party.me && Number.isInteger(s.level)).map((s) => s.level)) : null,
    /* the Talent points (null while the switch is off), and the Danger scale's section (null while the server sends none) */
    talents: talentFacts(cs),
    danger: dangerOf(cs),
    ...shellFacts(sh),
  };
}

/** The pointer line: the tutorial card this character is on while the guide runs (null until the server has
 *  said), its words stated from the same facts, then the "Next Steps" goal (src/data/hunt-tutorial.js nextGoal: a
 *  press the player can make now), or null until the server has said. `sh`: the shell's
 *  facts (header); without them every card that needs one is passed by. */
export function pointerCardOf(cs, sh) {
  if (gmOf(cs)) return null;   // the Game Master is never taught (Tyler 2026-12-27)
  const f = tutorialFactsOf(cs, sh);
  if (!f) return null;
  const card = currentCard(f);
  if (card) return cardFor(card, f);
  /* GOT IT ON WHAT NEXT HOLDS FOR THE VISIT (QA pass 16 B: pressed three times, it came back open): its id names every goal, so it moves with a
     Level or a skill; the hide is the line's own (goalHideOf), whatever goal it names */
  if ((f.hid && f.hid.has(GOAL_HIDE)) || f.huntId === 'mill_cellar') return null;
  const sk = skillsOf(cs), training = trainingOf(cs);
  return nextGoal({ ...f, defenseXp: sk && sk.defense ? sk.defense.xp : null, land: landOf(cs), refill: huntBlockOf(cs), works: hallWorksOf(cs), busy: !!(training && training.run) || !!f.job });
}

/* The ACCOUNT's field as the server last said (2026-12-14-shared-farm: one field for every hero, and any hero may
   harvest): how many plots hold a crop, and the READY plots per crop. Never this hero's Farming XP: a hero who has
   never planted, on land the others planted, does not have an empty farm. Null until the server has sent the field. */
function landOf(cs) {
  const field = farmFieldOf(cs);
  if (!field) return null;
  const ready = {};
  for (const p of field.plots.values()) if (p.ready) ready[p.crop] = (ready[p.crop] || 0) + 1;
  return { planted: field.plots.size, ready };
}
