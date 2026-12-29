// ════════════════════════════════════════════════════════════════════════
// src/session/tutorial-sections.js — THE TUTORIAL CARD A CHARACTER IS ON.
//
// PURE. The card is read from what the server projects (Level XP, skills, the open hunt and its units, the hunts it
// has been in, the bar it shows, the bar it stored and what it struck, the bag and the hunt bag, the loot rules, the
// Blessings, the death log, the hunt analyzer's supplies, the saved setups, the worn set, the shared land, the house,
// Tamsin's tally, the party), never from a client counter, so it is the same after a reload, on another device, and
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
//   roster      [{ slot, level, name, open, hunting, huntId }]  the account's heroes (AccountSession.roster rows, `open`: a
//                                CharacterSession is playing it, `hunting`: its own huntOf is open)
//   slotsOwned  number           the hero slots the account owns (the roster's length)
//   playLimit   number           how many heroes may play at once (AccountSession.limit(), the server's)
//   sellable    number           the stacks Sell all loot would sell now (src/shell/bag-model.js lootToSell, priced
//                                and unlocked through sellPlan)
//   upgrades    string[]         what Equip upgrades would put on (src/shell/upgrade-plan.js)
//   back        string           the hunt the player came back to after an absence (residue `coach.back`, away-recap.js)
// ════════════════════════════════════════════════════════════════════════
import { currentCard, cardFor, nextGoal } from '../data/hunt-tutorial.js';
import { gmOf, levelOf, heroVitalsOf, deathLogOf } from './character-sections.js';
import { huntOf, serverNowOf, settingsOf, huntBestsOf, analyzerOf, staminaOf, groundsSeenOf, sessionModeOfHunt } from './hunt-sections.js';
import { skillsOf, carriedOf, bagOf, bagCapOf, bankOf, rulesOf, equipmentOf, blessingsOf, presetsOf, nameOf, goldOf, huntBlockOf } from './item-sections.js';
import { farmFieldOf } from './farm-sections.js';
import { homeOf, chestsOf } from './home-sections.js';
import { tallyOf } from './tally-sections.js';
import { partyMembershipOf } from './party-sections.js';
import { trainingOf } from './training-sections.js';
import { hallWorksOf } from './hall-works-sections.js';
import { wearsArmour } from '../core/vitals.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { SAFE_DEPTH } from '../data/danger.js';
import { ITEMS } from '../data/items.js';
import { heldDistance, shotArmOf } from '../data/hunt-roles.js';
import { ARMOUR_WEIGHT, ARMOUR_SLOTS } from '../data/core-model.js';
import { towerOf } from './tower-sections.js';
import { flameOf } from './flame-sections.js';
import { recruitsOf } from './recruit-sections.js';
import { tradeJobsOf } from './trade-sections.js';
import { TRADES } from '../data/trades.js';
import { leftOf, talentsOf } from './talent-sections.js';
import { callGateOf } from './gate-sections.js';
import { dangerOf, depthNow, depthOf, onScale } from './danger-sections.js';
import { huntReportOf } from './report-sections.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ID = /^[a-z0-9_]{1,64}$/;
/* The "What next" line's hide (residue `coach.hid`): one key for the line, never its goal id (src/data/hunt-tutorial.js nextGoal: 'goal_' and its parts). */
const GOAL_HIDE = 'goal';
/** The key a Got it hides `card` under: the What next line's own for any goal it names, else the card's id. */
export const goalHideOf = (card) => (card && !card.done && /^goal(_|$)/.test(String(card.id)) ? GOAL_HIDE : card.id);
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const qtyMap = (rows) => (Array.isArray(rows) ? Object.fromEntries(rows.map((r) => [r.id, r.qty])) : null);
/* THE COMPANY'S TRADES (09-crafting 4.17: a hero's trade Levels are its company's), as the server's `trade_jobs.trades` states them: the XP by
   trade, and the best Level of the MAKING ones, which is what the Weighhouse's door reads (1079's hr_market_eligible: a gathering trade never
   opens it), each null while it has not said. */
const tradesOf = (cs) => { const s = tradeJobsOf(cs); return s ? Object.entries(s.trades) : []; };
export const benchLevelOf = (cs) => { const lv = tradesOf(cs).filter(([id]) => Object.hasOwn(TRADES, id) && TRADES[id].stage === 'make').map(([, r]) => r.level); return lv.length ? Math.max(...lv) : null; };
const tradeXpOf = (cs) => { const rows = tradesOf(cs); return rows.length ? Object.fromEntries(rows.map(([id, r]) => [id, r.xp])) : null; };

/* A slot as the coach reads it: the server's action, conditions and struck state ({ type, id, store, conditions,
   enabled, usable, count }), or null for an empty slot. */
const shownSlot = (s) => (s && !s.empty ? { type: s.action.type, id: s.action.id, store: s.action.store || null, conditions: s.conditions,
  enabled: s.enabled !== false, usable: s.usable !== false, count: Number.isInteger(s.count) ? s.count : null } : null);
/* A STORED slot (the wire shape the player saved) as the coach reads it, or null. */
const storedSlot = (s) => (isObj(s) && isObj(s.action) && typeof s.action.id === 'string'
  ? { type: s.action.type, id: s.action.id, conditions: Array.isArray(s.conditions) ? s.conditions.filter(isObj) : [] } : null);

/* The shell's facts, bounded: what the coach may read of them. */
function shellFacts(sh) {
  const o = isObj(sh) ? sh : {};
  const read = o.read instanceof Set ? o.read : Array.isArray(o.read) ? new Set(o.read) : null;
  const hid0 = o.hid instanceof Set ? o.hid : Array.isArray(o.hid) ? new Set(o.hid) : null;
  const taught = o.taught instanceof Set ? o.taught : Array.isArray(o.taught) ? new Set(o.taught) : null;
  const hid = hid0 || taught ? new Set([...(hid0 || []), ...(taught || [])]) : null;
  const roster = Array.isArray(o.roster) ? o.roster.slice(0, 8).filter((h) => isObj(h) && Number.isInteger(h.slot))
    .map((h) => ({ slot: h.slot, level: Number.isInteger(h.level) ? h.level : null, name: typeof h.name === 'string' ? h.name.slice(0, 40) : null,
      open: h.open === true, hunting: typeof h.hunting === 'boolean' ? h.hunting : null, huntId: typeof h.huntId === 'string' && ID.test(h.huntId) ? h.huntId : null, joins: Number.isInteger(h.joins) ? h.joins : null, withFriend: h.withFriend === true })) : null;
  return {
    read: read ? new Set(Array.from(read).filter((id) => typeof id === 'string' && ID.test(id))) : null,
    hid: hid ? new Set(Array.from(hid).filter((id) => typeof id === 'string' && ID.test(id))) : null,
    grouped: o.grouped,   // the new bar's own words, while it is the one on screen (src/shell/widgets/iron-coach.js)
    roster, slotsOwned: nat(o.slotsOwned), playLimit: nat(o.playLimit), sellable: nat(o.sellable),
    upgrades: Array.isArray(o.upgrades) ? o.upgrades.filter((id) => typeof id === 'string' && ID.test(id)).slice(0, 14) : null,
    outfit: isObj(o.outfit) && Number.isInteger(o.outfit.pieces) && Number.isSafeInteger(o.outfit.total) ? { pieces: o.outfit.pieces, total: o.outfit.total } : null,
    back: typeof o.back === 'string' ? o.back : null,
    /* the lesson this trip to town already had up (src/shell/coach-trips.js), or null */
    lesson: typeof o.lesson === 'string' && ID.test(o.lesson) ? o.lesson : null,
    /* the ground the Hunts window recommends this hero or its party (src/shell/hunt-list.js advisedHunt), or null */
    roomWaits: o.roomWaits === true,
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

/* The open hunt's depth ({ depth, of }) when the `danger` section says it plays the scale, else null. */
function depthFact(cs, open) {
  const d = dangerOf(cs);
  const p = d && d.playing;
  return p && open && p.hunt === open.huntId ? depthNow(p) : null;
}

/* WHAT DAYS TWO AND THREE BRING: `kingCall` whether the Rat King may be called out (the server's gate, by the wins on the ground: `won`), `floored` the highest ground
   this hero has held at SAFE_DEPTH, the most a hunt with no deaths allows. Each null until the server says. */
function ahead(cs) {
  const gate = callGateOf(cs, 'rat_king'), d = dangerOf(cs);
  const full = d ? Object.keys(d.deepest).filter((h) => HUNT_INDEX[h] && (depthOf(h, d.deepest[h]) || { depth: 0 }).depth >= SAFE_DEPTH).sort((a, b) => HUNT_INDEX[b].band[0] - HUNT_INDEX[a].band[0]) : null;
  return { kingCall: gate ? { ok: gate.ok, need: gate.need, won: gate.have } : null, floored: full ? full[0] || '' : null };
}

/* The newest hunt's fall backs, 0 once anybody died in it (a death is the Blessing card's lesson: QA pass 11 A12, "Backed off a depth to stay alive"
   in town right after a death), or null when the server sent no report. A boss room's ends the fight and steps nowhere (its end card says it), so it
   teaches no depth. */
function fallsOf(cs) {
  const r = huntReportOf(cs), h = huntOf(cs);
  return r && h && onScale(h.huntId) ? (r.falls.some((x) => x.pm === 0) ? 0 : r.falls.length) : null;
}

/* The house's next tier to buy, the server's prices: { owned, next: { name, gold, items } | null }, or null. */
function homeFacts(cs) {
  const h = homeOf(cs);
  if (!h) return null;
  const next = h.tiers.find((t) => !t.owned && t.tier > h.tier) || null;
  return { owned: h.tier > 0 || h.tiers.some((t) => t.owned), next: next ? { name: next.name, gold: next.gold, items: next.items } : null };
}

/* The next storage chest the server says can be built now, or null: { name, gold, items }. */
function chestFact(cs) {
  const c = chestsOf(cs);
  const n = c && c.next && c.next.canBuild ? c.next : null;
  return n ? { name: n.name, gold: n.gold, items: n.items } : null;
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
  const sk = skillsOf(cs);
  const st = settingsOf(cs);
  const field = farmFieldOf(cs);
  const tally = tallyOf(cs);
  const party = partyMembershipOf(cs);
  const bests = huntBestsOf(cs);
  const an = analyzerOf(cs);
  const stamina = staminaOf(cs);
  const bag = bagOf(cs);
  const bank = bankOf(cs);
  const rules = rulesOf(cs);
  const eq = equipmentOf(cs);
  const presets = presetsOf(cs);
  const ready = {};
  if (field) for (const p of field.plots.values()) if (p.ready) ready[p.crop] = (ready[p.crop] || 0) + 1;
  /* Where the server has seen this hero hunt (#58): hunt-sections.js groundsSeenOf, the Chronicle's answer too. */
  const visited = groundsSeenOf(cs);
  return {
    levelXp: lv.xp, charLevel: lv.level, self: Number.isInteger(cs && cs.slot) ? cs.slot : null, name: nameOf(cs),
    skillLevel: sk ? Math.max(1, ...Object.values(sk).map((r) => r.level)) : 1,
    benchLevel: benchLevelOf(cs),
    tradeXp: tradeXpOf(cs),
    /* the hero's trade job: false when none, { recipe, due } when one is held (due: the server's word, or its own end passed on its clock), null unsent */
    job: jobFact(cs),
    skillXp: sk ? Object.fromEntries(Object.entries(sk).map(([k, r]) => [k, r.xp])) : null,
    huntId: open ? open.huntId : null, sessionId: open ? open.sessionId : null,
    endReason: h && h.ended ? h.endReason : null,
    /* the ended hunt's mode takes nothing for a death (the Tower: session-modes.js deathLossPm 0), so no Blessing card speaks of it */
    freeDeath: h && h.ended ? sessionModeOfHunt(h.huntId).deathLossPm === 0 : null,
    /* the Burning Tower's best floor while the server offers the Tower (its section, the burning_tower switch), else null */
    towerBest: towerFact(cs),
    hearth: hearthFact(cs, bag),
    visited,
    unitKinds: new Set(open ? Array.from(open.units.values()).filter((u) => u.side === 'monster' && u.kind).map((u) => u.kind) : []),
    /* THE BAR: what the server SHOWS (the start kit's until one is stored; v0.2.42 put the role's spells first) and
       what the player STORED. Any Save restates the whole bar, so a stored fact is about what a slot now says. */
    slots: st ? st.slots.map(shownSlot) : null,
    stored: st ? st.storedBar.map(storedSlot) : null,
    discipline: st ? st.discipline : null, role: st ? st.role : null, stance: st ? st.stance : null,
    /* the Target and Distance the server holds (the first Sewer hunt's lessons name them, lane/teach-first-hunt) */
    targetMode: st ? st.targetMode : null, distance: st ? heldDistance(st.role, st.distance) : null,
    store: st ? st.store : null,
    carried: qtyMap(carriedOf(cs)), bag: qtyMap(bag), stacks: bag ? bag.length : null, bagCap: bagCapOf(cs),
    bankStacks: bank ? bank.length : null, bank: qtyMap(bank),
    lootRules: rules ? rules.loot : null,
    weapon: eq ? eq.weapon || null : undefined,
    ammo: eq ? eq.ammo || null : undefined,
    /* the worn weapon's own ammo kind (hunt-roles.js shotArmOf): bolts for a crossbow, arrows for a bow */
    arm: eq ? shotArmOf(ITEMS[eq.weapon]) : null,
    /* wears armor or a shield, so Defense trains (the engine's own test over the server's worn set) */
    armoured: eq ? wearsArmour(eq, ITEMS) : undefined,
    /* the armor slots that wear a piece with an armor weight (the first Dangerous run's DANGER_KIT) */
    armourWorn: eq ? ARMOUR_SLOTS.filter((s) => !!eq[s] && !!ITEMS[eq[s]] && !!ARMOUR_WEIGHT[ITEMS[eq[s]].armourClass]) : null,
    /* the latest hunt, open or ended (the hunt section keeps it until the next), and whether the hero has hunted a harder tier */
    lastHunt: h && h.huntId ? h.huntId : null,
    blessings: blessFacts(cs), death: deathFacts(cs),
    /* this hunt's supplies, as the analyzer counts them (none once it ended: the hunt the card speaks of is over) */
    supplies: an && !an.ended && open ? an.hero.supplies : null, huntMs: an && open ? an.sessionMs : null,
    hpMax: heroVitalsOf(cs).hpMax,
    presets: presets ? presets.length : null,
    /* `empty`: the field's open plots holding no crop (an extra plot past the cap is not open land) */
    landPlanted: field ? field.plots.size > 0 : null,
    land: field ? { ready, empty: Math.max(0, field.cap - Array.from(field.plots.values()).filter((p) => !p.extra && p.i < field.cap).length) } : null,
    home: homeFacts(cs), gold: goldOf(cs), chest: chestFact(cs),
    staminaMs: stamina ? stamina.msLeft : null,
    /* `tasks`: the held rows by task, each the server's count and whether it is done. `paidTasks`: the tasks she paid in the last day. */
    tally: tally ? { held: tally.held.length, paid: tally.recent.length, weight: !!tally.weight, capped: tally.paidToday >= tally.perDay,
      tasks: Object.fromEntries(tally.held.map((h) => [h.task, { kills: h.kills, target: h.target, done: h.done }])),
      paidTasks: Array.from(new Set(tally.recent.map((p) => p.task))) } : null,
    /* THE RECRUIT PRESS (1053-recruits.sql, Tyler RD-Q6 a): the server's offer ({ ready, count, level }), or null when there is none */
    recruits: recruitFact(cs),
    inParty: !!party && party.seats.length >= 2,
    /* a party another hero leads: only its leader's Hunts brings anyone in (town review T160) */
    follows: !!party && !party.isLeader,
    /* the names on this hero's party seats, the server's ([] in no party): who of the account is still outside it */
    partyNames: party ? party.seats.map((s) => s.name).filter(Boolean) : [],
    /* who sits in this party and the role each plays, the server's seats (the first Sewer hunt's "Your party" names them) */
    partySeats: party ? party.seats.filter((s) => !!s.name).map((s) => ({ name: s.name, role: s.role })) : [],
    /* the highest Level on this hero's party, this hero's own at its Level (the server's), or null in no party: what the party can still enter */
    partyTop: party ? Math.max(lv.level, ...party.seats.filter((s) => s.seat !== party.me && Number.isInteger(s.level)).map((s) => s.level)) : null,
    /* THE REDESIGN'S FIRST HOUR (lane/first-hour-rewrite): the Roads' points (null while the switch is off), the Danger scale's section
       (null while the server sends none), the running hunt's depth as the HUD says it, and the newest hunt's fall backs a hero lived through */
    talents: talentFacts(cs),
    danger: dangerOf(cs), ...ahead(cs),
    depth: depthFact(cs, open),
    falls: fallsOf(cs),
    partied: !!bests && Object.values(bests.grounds).some((g) => !!g.party),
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
