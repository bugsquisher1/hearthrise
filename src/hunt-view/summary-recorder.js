// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/summary-recorder.js — WATCHES ONE CHARACTER'S HUNTS FOR THE SUMMARY (QoL 8).
//
// Attached to every CharacterSession as it is made (attach(cs), registered by
// src/app/game-half.js), BEFORE the first envelope, so no event the timeline
// plays is missed: the scene and the log also drain that timeline, and a late
// subscriber would see nothing. Importing this module registers nothing.
// It keeps the newest events of the current hunt (summary-model.js
// createRecorder, de-duplicated by event id), and when the session's record
// says it ended it stores the summary card ONCE in the display-only residue
// field `huntSummaries`, with the death explanation (death-explain.js) taken
// from those events. It authors no number: it reads the server's sections.
// ════════════════════════════════════════════════════════════════════════
import { huntOf, partyOf, analyzerOf, goldFloorOf, settingsOf, liveHeroOf, serverNowOf, unitOfSeat } from '../session/hunt-sections.js';
import { roleIdOf, partyMembershipOf } from '../session/party-sections.js';
import { monsterName } from '../shell/widgets/bits.js';
import { explainDeaths } from './death-explain.js';
import { createRecorder, endedSessionOf, buildSummary, withSummary, withPastSummary, withTrainingStop, withLateLoot, atStart, levelLine, standingLine, trainedIn, runFallWords } from './summary-model.js';
import { factionOf } from '../session/faction-sections.js';
import { trainingOf, levelBefore } from '../session/training-sections.js';
import { huntAfterOf } from '../session/hunt-after-sections.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { levelOf, deathLogOf } from '../session/character-sections.js';
import { skillLevelsOf, skillsOf } from '../session/item-sections.js';
import { t } from '../render/player-text.js';
import { reportFrom, huntReportOf } from '../session/report-sections.js';
import { bossHoldLeft } from '../session/boss-hold.js';
import { reportFacts } from './hunt-report.js';
import { dangerOf } from '../session/danger-sections.js';

const ATTACHED = new WeakMap();

/* Did another hero share this hunt: the report's own seats, else the party the hero sits in as the card is made; null when the server says neither. */
function inParty(cs, rep) {
  if (rep && rep.took.length > 1) return true;
  const p = partyMembershipOf(cs);
  return p ? p.seats.length > 1 : cs.read('party') === undefined ? null : false;
}

/* The roles of the party this hero sits in as the card is made (the hero's own outside one); null while the server has said neither. */
function rolesOf(cs) {
  const p = partyMembershipOf(cs);
  return p ? p.seats.map((s) => s.role) : cs.read('party') === undefined ? null : [roleIdOf(cs)];
}

/* THE HUNT REPORT'S FACTS for session `s` (./hunt-report.js): the server's report counters `rep` (report-sections.js), the death log's rows
   for this session, its end and its start, and on the Danger scale the Risk and step it stood at: an ended session's own (risk_end /
   danger_end), an open one's the `danger` section's playing hunt. The same for a hunt viewed and closed: every input is a server number. */
function factsOf(cs, rep, s, since) {
  const p = !s.ended ? (dangerOf(cs) || {}).playing : null, live = p && p.hunt === s.hunt ? p : null;
  return reportFacts(rep, { since, deaths: (deathLogOf(cs) || []).filter((d) => d.session === s.id), reason: s.reason, enteredMs: s.enteredMs,
    hunt: s.hunt, risk: live ? live.risk : s.riskEnd, step: live ? live.step : s.dangerEnd, skills: skillsOf(cs), party: inParty(cs, rep), role: (settingsOf(cs) || {}).role || null });
}

/** THE DEPTH AND CAUSE FACTS OF ONE SESSION for the return card (../shell/windows/away.js): the newest hunt's own read now (the server's report and
    `danger` section), its falls the ones after the server's time `since` (the absence's); an older hunt's stored card. Null off the scale or for neither. */
export function depthFactsOf(cs, session, since) {
  const s = endedSessionOf(cs), rep = s && s.id === session ? huntReportOf(cs) : null, card = summariesOf(cs).find((x) => x.id === session);
  const f = rep ? factsOf(cs, rep, s, since) : card && card.report;
  return f ? f.depth || null : null;
}

/** THE GOLD AN HOUR ONE SESSION EARNED for the return card (lane/gold-per-hour): { goldH, wasteH }, the server's per-hour coins and loot and
    store supplies (the analyzer's per_hour.gold and per_hour.waste), the stored card's when it has one, else the analyzer's while it reads
    this session. Null when neither holds a rated hour of it. */
export function earnRatesOf(cs, session) {
  const card = summariesOf(cs).find((x) => x.id === session);
  if (card) return Number.isFinite(card.goldH) ? { goldH: card.goldH, wasteH: card.wasteH } : null;
  const an = analyzerOf(cs), ph = an && an.session && an.session.id === session && an.hero.rated ? an.hero.perHour : null;
  return ph && Number.isFinite(ph.goldAndLoot) ? { goldH: ph.goldAndLoot, wasteH: ph.waste } : null;
}

/** Who a unit is, off the sections the character holds right now (the log's rule: heroes by party, monsters by pose kind). */
function namerOf(cs) {
  return {
    name(u) {
      const h = huntOf(cs), p = partyOf(cs);
      const m = p && p.members.find((x) => unitOfSeat(cs, x.unit, x.seat) === u);
      if (m) return m.name;
      if (h && h.hero.unit === u && h.hero.name) return h.hero.name;
      const x = h && h.units.get(u);
      return (x && (x.name || (x.kind && monsterName(x.kind)))) || t('battle.someone');
    },
  };
}

/** The mana of the fallen hero and of its party, for "Druid at 4 mana". */
function vitalsOf(cs, u) {
  const p = partyOf(cs);
  if (!p) return { self: null, others: [] };
  /* as the screen plays it, the last save's only without a prediction (hunt-sections.js liveHeroOf): a save can be 90 s old */
  const all = p.members.map((m) => { const unit = unitOfSeat(cs, m.unit, m.seat); return { ...m, unit, ...liveHeroOf(cs, unit) }; });
  const self = all.find((m) => m.unit === u);
  return {
    self: self ? { mana: self.mana, manaMax: self.manaMax } : null,
    others: all.filter((m) => m.unit !== u && m.mana !== null && m.manaMax !== null).map((m) => ({ name: m.name, mana: m.mana, manaMax: m.manaMax })),
  };
}

export const whoOf = (u, fall) => {
  const v = fall.vitals || { self: null, others: [] };
  return { name: fall.an || t('battle.someone'), vitals: v.self || undefined, others: v.others };
};

/* HOW A FALL IS SAID on a hunt: the default (death-explain.js "died", "The killing blow"), and on a run ground its own, since a death
   there costs nothing (session-modes.js `tower`, `catacomb`): the Burning Tower's "Ashby was spat out", the Catacombs' "Ashby was carried
   up" (Keeper Dunn carries the hero up), each with "The last blow". */
export function fallWordsOf(hunt) {
  const run = runFallWords(hunt);
  return run ? { fell: run.fell, blow: t('tower.fell_blow') } : undefined;
}

/** The summaries the residue holds for this character, newest first. */
export function summariesOf(cs) {
  const r = cs && cs.record && cs.record.residue;
  return r && Array.isArray(r.huntSummaries) ? r.huntSummaries : [];
}

/** The gold reserve session `session` ended at (QA pass 7: the away card said 300 gp for a hunt that ended at 99,999): its recorded card's,
    else the server's reserve now (goldFloorOf), else null. Display only. */
export function sessionFloorOf(cs, session) {
  const card = session ? summariesOf(cs).find((x) => x && x.id === session) : null;
  return card && Number.isSafeInteger(card.floor) ? card.floor : goldFloorOf(cs);
}

/** The newest deaths of the current hunt, explained (memoised on what the recorder holds). */
export function liveDeaths(a) {
  const evs = a.rec.events();
  const sig = evs.length + ':' + (evs.length ? evs[evs.length - 1].atMs : 0);
  if (a.liveSig !== sig) { a.liveSig = sig; a.live = explainDeaths(evs, { whoOf, words: fallWordsOf(a.hunt) }); }
  return a.live;
}

/* A TRAINING CARD stored before the server's last stop for it landed (the `training` section can come after the `hunt` one that
   ended it): its fee and levels go on once they do (summary-model.js withTrainingStop). */
function fillTraining(cs, stop) {
  const filled = withTrainingStop(summariesOf(cs)[0], stop);
  if (filled) cs.setResidue('huntSummaries', withSummary(summariesOf(cs), filled));
}
/* ...and a hunt card stored before its loot landed takes the server's rows of that session when they come (summary-model.js withLateLoot) */
function fillLoot(cs, id) {
  const card = summariesOf(cs).find((x) => x && x.id === id);
  const filled = card ? withLateLoot(card, analyzerOf(cs)) : null;
  if (filled) cs.setResidue('huntSummaries', withSummary(summariesOf(cs), filled));
}

/* ...and a world boss's hunt recorded before his section said how it closed takes its last points and that the event ended it */
function fillEvent(cs, s) {
  const card = s.points === null ? null : summariesOf(cs).find((x) => x && x.id === s.id);
  if (!card || (card.points === s.points && card.reason === s.reason)) return;
  cs.setResidue('huntSummaries', summariesOf(cs).map((x) => (x === card ? Object.assign({}, x, { points: s.points, reason: s.reason }) : x)));
}

/* THE HUNT'S START, STAMPED ONCE (UI audit 2026-11-18 #1): the server's Level and skill levels while the session has paid nothing yet
   (summary-model.js atStart), so the end card can say "Level 9 → 10" from two server answers. A session first read mid-hunt is not
   stamped: its card names the Level it ended at and no start. Display state only (residue `huntStart`). */
const startOf = (cs) => { const r = cs && cs.record && cs.record.residue && cs.record.residue.huntStart; return r && typeof r.s === 'string' ? r : null; };
function stampStart(cs, s) {
  const was = startOf(cs), lv = levelOf(cs);
  if (!lv || !atStart(s) || typeof cs.setResidue !== 'function') return;
  const sk = {};
  for (const [id, r] of Object.entries(skillLevelsOf(cs) || {})) sk[id] = r.level;
  /* stamped again while it has paid nothing: the hunt can be read before the Level the last one ended on (play review, 2026-12-28: "Level 9 to 19" for a hero who set out at 10) */
  if (was && was.s === s.id && was.lv === lv.level && Object.entries(was.sk || {}).every(([id, l]) => sk[id] === l)) return;
  /* the server's standing per side as the hunt began, while it sends the `factions` section: the card's "First Flame standing: +11 h" */
  const f = factionOf(cs);
  cs.setResidue('huntStart', f ? { s: s.id, lv: lv.level, sk, fx: Object.assign({}, f.standing) } : { s: s.id, lv: lv.level, sk });
}

/**
 * Start recording a character's hunts (idempotent). Safe to call from any
 * paint: the first call subscribes, later calls are a lookup.
 */
export function attach(cs) {
  let a = ATTACHED.get(cs);
  if (a) return a;
  const names = namerOf(cs);
  /* `prevStart`: the start stamp a newer session's replaced, `pastDone`: the earlier sessions recordPast has judged (recordPast) */
  a = { rec: createRecorder({ names }), sid: null, hunt: null, done: new Set(), fresh: null, passed: null, shown: null, live: null, liveSig: '', prevStart: null, pastDone: new Set() };
  ATTACHED.set(cs, a);
  cs.timeline.subscribe((ev) => { a.rec.add(ev, (u) => vitalsOf(cs, u)); });
  cs.subscribe(() => {
    const s = endedSessionOf(cs);
    if (!s) return;
    if (!s.ended) {
      /* the last hunt's end is old news once the next one runs (hunting review 2026-12-23 H157: a press on each other hero's card opened its report over the fight) */
      if (a.sid !== s.id && !trainedBy(s.hunt)) a.fresh = null;
      if (a.sid !== s.id) { a.started = a.sid !== null || a.done.size > 0; a.rec.reset(); a.sid = s.id; a.hunt = s.hunt; a.live = null; a.liveSig = ''; }
      const was = startOf(cs);
      if (was && was.s !== s.id) a.prevStart = was.s;
      stampStart(cs, s);
      return;
    }
    const tr = trainingOf(cs);
    const stop = tr ? tr.lastStop : null;
    if (a.done.has(s.id)) { fillLoot(cs, s.id); fillEvent(cs, s); }
    if (a.done.has(s.id)) return fillTraining(cs, stop);
    a.done.add(s.id);
    /* Recorded on an earlier page and NOT CLOSED: it opens again until the player closes it (Steam EA fit bar C2; critic audit 2026-12-11, phone:
       the second reload left an empty Summary bar and the card's Recruit your party went with it), but only while it has not been on screen: one
       already seen keeps its way back (the hunt bar's Report, summaryDone) and stays shut (critic iron-play P2-12: it opened on every load). */
    if (summariesOf(cs).some((x) => x.id === s.id)) { if (!summaryClosedFor(cs, s.id) && !seenCard(cs, s.id)) a.fresh = s.id; return; }
    const ex = a.sid === s.id ? explainDeaths(a.rec.events(), { whoOf, words: fallWordsOf(s.hunt) }) : { deaths: [] };
    const deaths = ex.deaths.map((f) => f.lines.join(' '));
    a.fresh = s.id;
    a.recorded = { id: s.id, at: Date.now() };
    const an = analyzerOf(cs);
    const f = factionOf(cs);
    const line = Object.assign(levelLine(s.id, startOf(cs), levelOf(cs), skillLevelsOf(cs), trainedIn(s, an)),
      { standing: standingLine(s.id, startOf(cs), f ? f.standing : null) });
    cs.setResidue('huntSummaries', withSummary(summariesOf(cs), buildSummary(s, an, deaths, roleIdOf(cs), stop, line, factsOf(cs, huntReportOf(cs), s), rolesOf(cs))));
  });
  return a;
}

/**
 * EVERY HUNT REACHES EARLIER HUNTS (post-140 audit C4: both Wickstead days and the Glade death never did, the list filled with yard rows).
 * attach() keeps a card when the `hunt` section shows its session ended, but a hunt that ended with the page closed and was followed by a
 * training session (its plan, src/data/hunt-after.js) is never the section's again. The server still names it: hunt_after.last while the
 * yard runs (the newest ended session), and this page's start stamp (residue huntStart), or the one a newer start replaced. These are the
 * sessions the list lacks; the alert centre reads each once (src/shell/alerts.js, src/session/past-hunt.js) and hands it to recordPast.
 * @returns {string[]}
 */
export function pastToRead(cs) {
  const s = endedSessionOf(cs);
  if (!s) return [];
  /* every CharacterSession is attached as it is made (observeSessions); a reader with no recorder has no replaced stamp to name */
  const a = ATTACHED.get(cs), have = new Set(summariesOf(cs).map((x) => x.id)), after = huntAfterOf(cs), st = startOf(cs);
  const ids = [after && after.last ? after.last.session : null, st ? st.s : null, a ? a.prevStart : null];
  return [...new Set(ids)].filter((id) => typeof id === 'string' && id !== s.id && !have.has(id) && !(a && a.pastDone.has(id)));
}

/**
 * An earlier session's card from the server's answer for it (`an`: past-hunt.js, the analyzer's reading with its `session` facts): an
 * ended hunt, never a training session (its own newest card is kept by attach, older ones add nothing). The server's tally only: no Level
 * line and no death lines (this page saw none of its events), Hunt again only when the server named the setup. Placed by its end time and
 * never opened by itself (the away card is the return's notice). True when stored. Display only.
 */
export function recordPast(cs, id, an) {
  const a = ATTACHED.get(cs);
  if (a) a.pastDone.add(id);
  const f = an && an.session;
  if (!f || f.id !== id || !an.ended || !f.hunt || trainedBy(f.hunt) || summariesOf(cs).some((x) => x.id === id) || typeof cs.setResidue !== 'function') return false;
  const s = { id, ended: true, hunt: f.hunt, reason: f.reason, forfeit: false, by: null, why: null, preset: f.preset, hoursLimit: f.hoursLimit,
    enteredMs: f.enteredMs, endedMs: f.endedMs, bag: [], tally: null, died: null, tier: f.tier, riskEnd: f.riskEnd, dangerEnd: f.dangerEnd,
    fight: null, call: null };
  const card = buildSummary(s, an, [], roleIdOf(cs), null, null, factsOf(cs, reportFrom(f.report), s));
  return !!card && cs.setResidue('huntSummaries', withPastSummary(summariesOf(cs), card)) === true;
}

/* a training session still on, told as its last stop will tell it (summary-model.js trainingCard): the gold its hours took so far and the skill's level before
   the session's XP and now. Without it the card had no cost beside a panel that named one (hunting review 2026-12-23 H132). */
function trainedSoFar(cs, s) {
  const tr = trainingOf(cs), run = tr && tr.run;
  if (!run) return null;
  const has = (skillsOf(cs) || {})[run.skill], xp = Math.floor(Number(((s.tally || {}).xp || {})[run.skill]) || 0);
  return { session: s.id, skill: run.skill, xp, paid: run.where === 'yard' ? run.paid : 0, from: has ? levelBefore(run.skill, has.xp, xp) : null, level: has ? has.level : null };
}

/**
 * THE HUNT ON NOW, AS ITS CARD (UI audit 2026-11-18: Summary pressed in a hunt showed the hunt before it). The open session read the way
 * its end card will be (buildSummary over the server's analyzer, its Level line from the start stamp), with `live` and the server's start
 * time `since`, `saved` the moment its numbers were counted; never stored, and replaced by every envelope. Its falls are the window's "Just now" lines (liveDeaths), not the card's.
 * Null with no hunt open. Display only.
 */
export function liveSummaryOf(cs) {
  const s = endedSessionOf(cs);
  if (!s || s.ended) return null;
  const an = analyzerOf(cs);
  const line = levelLine(s.id, startOf(cs), levelOf(cs), skillLevelsOf(cs), trainedIn(s, an));
  const card = buildSummary(s, an, [], roleIdOf(cs), trainedSoFar(cs, s), line, factsOf(cs, huntReportOf(cs), s));
  return card ? Object.assign(card, { live: true, since: s.enteredMs, saved: an ? an.settledMs : null }) : null;
}

/* How long a summary must have been up for its moment to count when the page is left. */
const SUMMARY_READ_MS = 8000;

/** The page is being left (not only hidden): a summary recorded this moment has not had its moment, so the next load opens it (played 2026-11-04: a reload 0.7 s
    after Play, on a hunt that ended away, left no summary and no bar to find it by). A closed one is the player's and stays closed. Display state only. */
export function forgetUnreadSummary(cs) {
  const a = ATTACHED.get(cs);
  const r = a && a.recorded;
  if (!r || a.closed === r.id || Date.now() - r.at >= SUMMARY_READ_MS) return false;
  a.recorded = null;
  return cs.setResidue('huntSummaries', summariesOf(cs).filter((x) => x.id !== r.id));
}

/** True when this ended hunt's summary has had its moment, so the hunt bar stays out of town: it was recorded before this page loaded and won't open
    by itself, so a reload must not stand the bar back up (the panel 2026-11-01: the Havora / Town / Home strip gone until Summary), or it was closed
    (summaryClosedBy). Kept on the CHARACTER: a switch of the viewed hero remounts the shell, and the bar came back with every switch. */
export function summaryDone(cs, sessionId) { const a = attach(cs); return a.closed === sessionId || closedCard(cs, sessionId); }
/* the stored card says the player closed it (a reload keeps the way back to an unclosed one, QA pass 8) */
const closedCard = (cs, sessionId) => summariesOf(cs).some((x) => x.id === sessionId && x.closed === true);
/* the stored card says it has been on screen (summarySeen) */
const seenCard = (cs, sessionId) => summariesOf(cs).some((x) => x.id === sessionId && x.seen === true);

/** Has the player closed this ended hunt's summary? (Its alert line then has nothing left to say: src/shell/alerts.js.) */
export function summaryClosedFor(cs, sessionId) { const a = ATTACHED.get(cs); return (!!a && a.closed === sessionId) || closedCard(cs, sessionId); }

/** The player closed the summary, or left it open and went to another hero. A closed summary stays closed: its record lands now, as a dismissed
    death does (death-popup.js), so a reload inside the residue's debounce can't lose it and open the summary again. */
export function summaryClosedBy(cs) {
  const h = huntOf(cs);
  if (!h || !h.ended) return;
  const a = attach(cs);
  a.closed = h.sessionId;
  if (a.fresh === h.sessionId) a.fresh = null;   // read on the return, it doesn't open once more as the hunt's end (review 2026-12-31: the same report three times)
  const all = summariesOf(cs);
  if (all.some((x) => x.id === h.sessionId && x.closed !== true)) cs.setResidue('huntSummaries', all.map((x) => (x.id === h.sessionId ? Object.assign({}, x, { closed: true }) : x)));
  if (typeof cs.flushResidue === 'function') cs.flushResidue().catch(() => {});
}

/** True once when a NEW hunt starts on this page after another (playtest v0.2.127: the last hunt's summary stayed open over
    the next): the shell closes the summary when it is. Display state only. */
export function takeStarted(cs) {
  const a = attach(cs);
  const f = a.started === true;
  a.started = false;
  return f;
}

/** The ended hunt's summary is on screen: kept on its card, so a switch back to this hero on a later page does not open it again. */
export function summarySeen(cs) {
  const h = huntOf(cs), all = summariesOf(cs);
  if (h && h.ended && all.some((x) => x.id === h.sessionId && x.seen !== true)) cs.setResidue('huntSummaries', all.map((x) => (x.id === h.sessionId ? Object.assign({}, x, { seen: true }) : x)));
}

/** A switch of the hero on screen: the summary of a hunt a party mate's card has told does not open by itself (2026-12-18: an old one popped up at
    a press on a hero's tab; playtest loop 5: each of the four heroes' own did, over the open window, though the first card had told the whole
    company's). A hunt that ended unseen still opens (DP-7). Its hunt bar's Summary is the way back, and a reload on this hero opens it. `mates`:
    the account's other heroes in its party. */
export function passEnded(cs, mates) {
  const a = attach(cs), over = (c) => { const h = huntOf(c); return h && h.ended ? h.sessionId : null; };
  const told = over(cs) !== null && (mates || []).some((m) => m !== cs && over(m) !== null && attach(m).shown === over(m));
  a.passed = told || seenCard(cs, over(cs)) ? over(cs) : null;
}

/** Is another of the account's heroes, `peers`, still on its way out of the hunt this party left (`cur`, a card), within `ms` of that end? Its part is not counted yet. */
export const partyComing = (cs, peers, cur, ms) => !!cur && !cur.live && cur.reason === 'left' && (serverNowOf(cs) ?? Date.now()) - cur.at < ms && peers.some((o) => {
  const p = partyMembershipOf(cs), c = o !== cs && p && (partyMembershipOf(o) || {}).id === p.id ? liveSummaryOf(o) : null;
  return !!c && c.hunt === cur.hunt && (typeof o.leaveAt !== 'function' || o.leaveAt() !== null);   // one that hunts on is not coming: its party's report read a dash for 40 s (audit 91)
});

/* THE REPORT OF A HUNT THE PARTY LEFT OPENS ONCE EVERYONE IS HOME (four play reviews, 2026-12-29: it opened on the first hero home, all dashes, and the others' rows
   and loot came in one by one). A hero later than this is not waited for. */
const HOME_WAIT_MS = 12000;

/** True once per freshly ended hunt: the shell opens the window when it is. `peers`: the account's open heroes. */
export function takeFresh(cs, peers = []) {
  const a = attach(cs);
  if (a.fresh !== null && partyComing(cs, peers, summariesOf(cs).find((c) => c.id === a.fresh), HOME_WAIT_MS)) return false;
  if (a.fresh !== null && bossHoldLeft(cs, Date.now()) > 0) return false;   // his loot is still falling: the report waits (boss-hold.js)
  const f = a.fresh;
  a.fresh = null;
  if (f !== null) a.shown = f;
  return f !== null && f !== a.passed;
}
