// ════════════════════════════════════════════════════════════════════════
// src/shell/away-recap.js — "WHILE YOU WERE AWAY": ONE LINE ON RETURN.
//
// The fresh-hero play (designer 2026-10-22): back after an hour, the hero was
// still hunting (good), but nothing said what had happened: no Levels gained,
// no coin, no kills, no reason a hunt stopped. Hunts run on the server with the
// game closed (Tyler 2026-10-18), so the return is the moment that sells it.
//
// HOW. While a character's hunt runs on screen, its last-seen SERVER numbers are
// stamped into the display-only residue field `awaySeen` (src/session/residue.js):
// the hunt session, the server clock, Level XP and the Level the server made of it, the coins THIS hero's hunt has taken
// (the analyzer's, never the purse: gold is the account's, 2026-12-15-account-gold.sql,
// so the purse moves with every hero) and the session's kills. On the next visit the
// first envelope is compared with that stamp: if at least AWAY_MIN_MS of server time
// has passed, one alert line says what changed (src/shell/alerts.js, kind `away`),
// once (its id carries the stamp's time, and alerts remember the ids they showed).
// Every number in the line is a difference of two server answers; nothing is
// predicted or spendable.
//
// WHEN IT IS WRITTEN (beta cost 2026-11-01: a put a minute per hero, 1 of a hunt's 8.3 requests a minute). When the page
// is left, for every open hero (hidden, closed, signed out: alerts.js leaving, src/app/boot.js), on a fetch that outlives
// the page. A hunt the page has not stamped yet is stamped at once, and a hunt on screen is renewed every AWAY_MIN_MS, so a
// tab killed with no goodbye still has an answer, its absence overstated by less than the shortest one the line speaks of.
// A page flickering in and out of view writes at most once per LEAVE_EVERY_MS. A hunt that ended in view gets one last
// stamp with its final numbers, or the return would credit what the player watched.
//
// THE SERVER'S MARK (AR-6 follow-up, 2026-11-22; 1060-watched-stamp.sql). No goodbye is certain: a crash or an OS kill sends
// nothing, and the return then counted up to one renewal (10 min) of watched hunting as earned away. The server marks the hero's
// numbers at each viewed ask (hunt-settle.js, the `watched` section: the mark before this return, else null), so a return is
// judged from the LATER of the page's own stamp and that mark (judgedStampOf): a lost goodbye overstates by at most one ask
// (16 s), a landed one is later and wins. The page's own stamp still renews as above; only the judgment reads the mark.
// A LOOK TOO SHORT TO RENEW ANY STAMP ENDS NO ABSENCE EITHER (QA pass 11, played: "Torr +20,431" for 30 min beside "Ysolde +413,521" for ten hours,
// one header). The page in view renews every open hero's stamp, so a mark more than one renewal past its hero's own stamp was taken in a look of
// seconds (the server had no earlier mark of a hero first viewed in it): the stamp stands, as every other hero's does, and the card is one span.
// A PEEK ENDS NO ABSENCE (play-fix-state 2026-11-28, played): a visit the server saw for under a minute (a reload closed two seconds
// into the card) leaves the server's absence where it was, as this page holds its own stamp over an unread card; the mark had moved,
// and the return said "Away 2 h, Level 8 to 9" for four hours away while every unviewed hero still said Level 6.
//
// THE RETURN (panel 2026-11-01, played): the line says what to do next: the stamina left, or how long ago a hunt ended and
// the stamina rested since. And markBack records the hunt the player came back to (residue `coach.back`), so the coach's
// "just now" cards stand aside and no card opens over it (hunt-tutorial.js fresh_hunt, launcher-coach.js restsNow).
//
// THE CARD NEVER OUTLIVES ITS LAST WORDS (friends' panel 2026-11-01: "Still hunting" in town, hours after the hunt ended). What
// happened while away is history and stays as it came up. What the hunt is doing now is read from each new envelope (awayLineNow,
// src/shell/alerts.js scan), and a hunt that ends with the card up takes the card: its summary or its own alert is the notice now.
// EXCEPT AN END THAT IS PART OF THE RETURN (audit 2026-11-15 F9: 12 h of stamina, 12 h away; the first envelope still showed the hunt, the settle ended it seconds
// later, and the card went with "Level 17 to 24", the best line of the return, twice in a row). A hunt whose end the server dates no later than RETURN_SETTLE_MS after
// the card came up (both the server's clock) ended while the player was away or as they walked in: the card stays and says it ended, as a card raised after the end does.
//
// ONLY A RETURN IS JUDGED (src/shell/alerts.js): this page's first read of the hero, or its first after the page was left. A hunt on
// screen past the stamp's age is being watched, not missed: it renews the stamp and says nothing.
//
// A NEW HERO'S FIRST RETURN SPEAKS SOONER (designer 2026-11-10, played: the return was the best moment of the game, and a new player who
// came back at minute 5 got nothing). Until this hero has come back to a hunt once (residue `coach.back`), and while the stamp is of a hero
// under the first real ground's Level, the shortest absence is FIRST_AWAY_MIN_MS and the stamp is renewed that often. After that first
// return, AWAY_MIN_MS as ever. Only when the line speaks moves: its numbers are still two server answers.
//
// IN VIEW, A TIME SKIP (tools/qa/local-world.mjs) IS NOT AN ABSENCE. It moves the hunt, not the clock, so the stamp stays as young as
// real time says; a tab closed with no goodbye right after one reports the skipped stretch too. No real clock can do that: a stamp is
// never older than the absence it reports plus the renewal below, and its time and its numbers are the same stamp's.
//
// THE RETURN NEVER LIES OR GOES SILENT (full-game audit 2026-11-18, A2 A6 A22):
//   GOLD is what the purse kept: the coins the absence looted less the store gold its supplies took (the analyzer's `coins` and `waste`,
//     both stamped), never the coins alone ("+6,182 gold" while the purse rose 1,843), and less the fee of a yard that took over (the
//     training section's, post-140 audit C3: +29,219 said while the purse rose 25,925); a yard fee the server has not said, no Gold.
//   THE YARD THAT TOOK OVER a hunt (its plan, src/shell/hunt-after.js) leaves the hunt's line standing: the stamp's hunt ended while the
//     player was away and the server opened the training session after the stamp, so the line tells that hunt from what outlives it (the
//     Level, the death row) and then the yard. A 12 h hunt and a death went untold because the newest session was the yard's.
//     Its Gold, Kills and Best find are the hunt's own tally, which the envelope no longer carries (its analyzer is the yard's): the server's
//     answer for that one session, read once by the alert centre (src/session/past-hunt.js, post-patch audit B4); until it comes, none is said.
//   A SKILL THE ABSENCE TRAINED says its levels: the stamp keeps the server's level of the skill a training session (or the yard a hunt
//     goes on to) trains, and the return says "Melee 28 to 34" from two server answers.
//
// THE NIGHT AFTER A HUNT THAT ENDED ITSELF (audit 2026-11-29 R-01, lane L2; 02-architecture.md section 9: "one return card ... then Carry on").
// The Mill Cellar ends itself at Level 5 (hunt-grounds.js endsAtLevel), often in view; the player closed the game, came back ten hours later
// and nothing at all was said, so the night read as lost and nothing pointed at the next press. A hunt that ended ON ITS OWN in view
// (hunt-sessions.js RESUME_AFTER_END, never a Leave by hand) keeps its stamp past its end, renewed like a running hunt's (every
// STAMP_EVERY_MS in view, at the leave), so the absence counts from the leave. Back at least IDLE_AWAY_MIN_MS later, ONE idle line: the
// hero waited in town, how long ago the hunt ended and why, the stamina now; the card's press is that end's own (the next ground after a
// ground outgrown, Hunt again after stamina). No figure: nothing was earned. Once told, the stamp goes `idle` (IDLE_STAMP), which never
// speaks, so it is said once a hunt, never on every return (audit 2026-11-18 A23's nine days of one old card).
//
// THE CARD STAYS UNTIL IT IS CLOSED (fit bar C2, critic audit 2026-12-11 P2-5: a reload took the card; a later load told one hero's +90k for the
// party's +328k). Its stamp is PINNED (`o: 1`) as the card comes up: judged from it (judgedStampOf) and never renewed (pinStands), so every load
// tells the same card until it is closed or a new hunt takes it (alerts.js release). Every number is still two server answers.
// ════════════════════════════════════════════════════════════════════════
import { levelOf, deathLogOf } from '../session/character-sections.js';
import { huntOf, analyzerOf, serverClockOf as serverNowOf, staminaOf, watchedOf } from '../session/hunt-sections.js';
import { nameOf, skillsOf } from '../session/item-sections.js';
import { huntAfterOf } from '../session/hunt-after-sections.js';
import { pastHuntOf } from '../session/past-hunt.js';
import { AFTER_INDEX } from '../data/hunt-after.js';
import { deathWords } from './death-popup.js';
import { huntName } from '../session/party-sections.js';
import { cameHomeWords } from '../data/party-words.js';
import { whole, gold as goldWords, shortTime } from '../render/format.js';
import { isWorkStamp, workStampOf, awayWorkLineOf, awayWorkSettled, newWorkSince, sameJobs } from './away-work.js';
import { bestFind, findsOf, standoutsOf, endLabel, goldOutWords, runEndWords } from '../hunt-view/summary-model.js';
import { t } from '../render/player-text.js';
import { afterHuntOf, afterHuntWords, endedAlone, withFloor, picksPartyRule, spanWords, spareSupplyOf, staminaFreeOf, WAITED_FROM_MS } from './after-hunt.js';
import { afterDoneWords } from './hunt-after.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { trainingPhrase, yardPaidOf } from '../session/training-sections.js';
import { flameHuntOf } from '../session/flame-sections.js';
import { skillWord, endedWords as trainingEndWords } from './training-words.js';

/* Less time away than this is a reload or a quick look, not an absence. */
export const AWAY_MIN_MS = 10 * 60 * 1000;
/* A new hero's first return (see the header): the shortest absence its first line speaks of. */
export const FIRST_AWAY_MIN_MS = 3 * 60 * 1000;
/* A hero is new under the Level of the first ground past the tutorial room (hunt-tutorial.js: the coach's first hour ends there). */
const NEW_HERO_BELOW = HUNT_INDEX.millrace_sewer.band[0];
/* How often the last-seen stamp is renewed while a hunt runs on screen, for a tab that dies with no goodbye. */
export const STAMP_EVERY_MS = AWAY_MIN_MS;
/* An end the server dates within this of the card coming up is the return's own (the settle catching up with a hunt that ran out while away), not one the player watched. */
const RETURN_SETTLE_MS = 2 * 60 * 1000;
const endedOnReturn = (h, a) => Number.isFinite(h.endedAtMs) && Number.isFinite(a.cameAt) && h.endedAtMs <= a.cameAt + RETURN_SETTLE_MS;
/* The most often leaving writes (one residue put per character): a page that flickers in and out of view is no absence. */
export const LEAVE_EVERY_MS = 60 * 1000;
/* Two absences closer than one stamp's pace are one (away-recap.js: a hero in view is stamped every STAMP_EVERY_MS, a leave at most every
   LEAVE_EVERY_MS, so the viewed hero's stamp and the rest's can stand minutes apart: "Away 12 h 13 min" over three lines of 12 h 16 min) */
export const ONE_SPAN_MS = STAMP_EVERY_MS + LEAVE_EVERY_MS;
/* THE IDLE LINE (see the header): the shortest idle absence it speaks of. Longer than a hunt's AWAY_MIN_MS: a hunt's line has numbers
   to tell after ten minutes, an idle one only the next press, which is worth a card when hunting time was missed, not after a short break. */
export const IDLE_AWAY_MIN_MS = 60 * 60 * 1000;
/* The stamp of a hero whose last end has been told, or whose job stopped in view: it never raises a line. */
export const IDLE_STAMP = 'idle';
/* A hunt that ended on its own (after-hunt.js endedAlone): a Leave by hand, or a change, is the player's own stop and says nothing after. */
const endedItself = (h) => !!h && h.ended === true && endedAlone(h.endReason);

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const stampOf = (cs) => {
  const r = cs && cs.record && cs.record.residue && cs.record.residue.awaySeen;
  return isObj(r) && typeof r.s === 'string' && Number.isSafeInteger(r.at) ? r : null;
};
/* THE STAMP A RETURN IS JUDGED FROM (see the header, THE SERVER'S MARK): the later of the page's own and the server's watched mark.
   Only the judgment reads it; the page's own stamp keeps its own renewals (stampAway). */
const judgedStampOf = (cs) => {
  const own = stampOf(cs), seen = watchedOf(cs);
  /* a card still up is judged from its pinned stamp (THE CARD STAYS) */
  if (own && own.o === 1) return own;
  if (!seen || (own && seen.at <= own.at)) return own;
  return own && own.s === seen.s && seen.at - own.at > STAMP_EVERY_MS + LEAVE_EVERY_MS ? own : seen;
};

/**
 * The shortest absence the line speaks of for this hero, which is also how often its stamp is renewed in view: FIRST_AWAY_MIN_MS until
 * its first return has been told, while it is new by the server's Level in the stamp (else its `level` block now; neither: not new), else AWAY_MIN_MS. `was`: the stamp
 * being judged; the return markBack recorded for that very stamp is still the first (a second read of it says the same line).
 */
export function awayMinMsOf(cs, was) {
  const coach = cs && cs.record && cs.record.residue && cs.record.residue.coach;
  const told = isObj(coach) && typeof coach.back === 'string';
  if (told && !(was && coach.back === was.s && coach.backAt === was.at)) return AWAY_MIN_MS;
  const lv = levelOf(cs);
  const level = was && Number.isSafeInteger(was.lv) && was.lv >= 1 ? was.lv : lv ? lv.level : 0;
  return level >= 1 && level < NEW_HERO_BELOW ? FIRST_AWAY_MIN_MS : AWAY_MIN_MS;
}

/** "1 h 58 min", "25 min". */
const awayWords = spanWords;
/* Plain words where the shared copy says "1:1" (that copy ships in the engine's bundle; this line is the client's). How it comes back is the end card's. */
const STAMINA_WORDS = Object.freeze({ stamina: t('shell.out_of_stamina') });
const signed = (n, unit) => (n >= 0 ? '+' : '−') + whole(Math.abs(n)) + ' ' + unit;

/* The absence in one chat line (?ui=iron, windows/chat-iron.js): the place, how long the hero was there of it (nine days away read as a 216 hour hunt,
   play review 2026-12-28), the XP and the gold. The rest is the Hunt Report's. */
const briefOf = (f) => f.name + ': ' + [f.place, shortTime(f.there), f.xp ? t('shell.n_xp', { n: (f.xp > 0 ? '+' : '−') + whole(Math.abs(f.xp)) }) : '', f.gold ? (f.gold > 0 ? '+' : '−') + goldWords(Math.abs(f.gold)) : ''].filter(Boolean).join(', ');

/* The coins this hero's hunt has taken, and the store gold its supplies took (the analyzer's session tally, `coins` and `waste`), or null. */
const coinsOf = (a) => (a && a.hero && Number.isSafeInteger(a.hero.gold) && a.hero.gold >= 0 ? a.hero.gold : null);
const spentOf = (a) => (a && a.hero && Number.isSafeInteger(a.hero.waste) && a.hero.waste >= 0 ? a.hero.waste : null);

/* The skill this session trains: a training session's own, or the yard skill the running hunt's plan goes on to (hunt_after.now,
   frozen at Enter), or null. */
function trainedSkillOf(cs, h) {
  const own = trainedBy(h.huntId);
  if (own) return own.skill;
  const a = huntAfterOf(cs);
  const row = a && a.now && a.now.session === h.sessionId ? AFTER_INDEX[a.now.choice] : null;
  return row && row.runs === 'training' && a.now.skill ? a.now.skill : null;
}

/** The numbers to stamp now (server's), or null when there is no hunt or the server has not said yet. */
function awayStampOf(cs, h) {
  const lv = levelOf(cs);
  const now = serverNowOf(cs);
  if (!h || !lv || !Number.isFinite(now)) return null;
  const a = analyzerOf(cs);
  const kills = a && a.hero && Number.isFinite(a.hero.kills) ? Math.floor(a.hero.kills) : null;
  const gold = coinsOf(a), sp = spentOf(a);
  const k = trainedSkillOf(cs, h);
  const sk = k ? (skillsOf(cs) || {})[k] : null;
  /* `b`: the gear and Rares this hunt had found, `n`: the Remains it had burned (a fuel run's is the fuel held), so the card says only what came since */
  const fl = flameHuntOf(cs, h.sessionId);
  /* `lv`: the Level the server said with that XP. The return compares it with the Level the server says then; a Level
     worked out here from the stamped XP would be this build's curve (character-sections.js levelOf). `sl` likewise for skill `k`. */
  return { s: h.sessionId, at: Math.floor(now), xp: lv.xp, lv: lv.level, ...(h.huntId ? { h: h.huntId } : {}), ...(gold !== null ? { gold } : {}),
    ...(gold !== null && sp !== null ? { sp } : {}), ...(kills !== null ? { kills } : {}), ...(a && a.hero ? { b: standoutsOf(a.hero.loot) } : {}), ...(fl ? { n: fl.units, sg: fl.soldGold } : {}), ...(sk ? { k, sx: sk.xp, sl: sk.level } : {}) };
}

/* a figure summed over several hunts, or null where one of them has not said it */
const sumOf = (list, f) => list.reduce((n, x) => { const v = f(x); return n === null || v === null ? null : n + v; }, 0);

/** The gold the purse kept over the absence: { gold, looted, paid, yard }, each two server answers, or null when the stamp kept no store spend
    (a stamp from before `sp`: the coins alone are never said as gold). `yard`: what the yard that took over billed (all of it inside the
    absence: it opened after the stamp), the server's; null when it has not said, and then no gold is said (post-140 audit C3).
    `again`: the hunts a hero came back to after a death, all of them inside the absence. */
function goldOf(was, a, yard = 0, again = []) {
  const coins = coinsOf(a), spent = spentOf(a), more = sumOf(again, coinsOf), cost = sumOf(again, spentOf);
  if (!Number.isSafeInteger(was.gold) || !Number.isSafeInteger(was.sp) || coins === null || spent === null || more === null || cost === null || !Number.isSafeInteger(yard)) return null;
  const looted = Math.max(0, coins - was.gold) + more, paid = Math.max(0, spent - was.sp) + cost;
  return looted || paid || yard ? { gold: looted - paid - yard, looted, paid, yard } : null;
}

/** The trained skill's levels over the absence: { skill, from, to, xp }, two server answers, or null (no skill stamped, no gain). */
function trainOf(cs, was) {
  const sk = typeof was.k === 'string' ? (skillsOf(cs) || {})[was.k] : null;
  if (!sk || !Number.isSafeInteger(was.sl) || !Number.isSafeInteger(was.sx) || sk.xp <= was.sx) return null;
  return { skill: was.k, from: was.sl, to: sk.level, xp: sk.xp - was.sx };
}
/* "Melee 28 to 34, +120,000 Melee XP" (the level only when it rose). */
const trainWords = (tr) => (tr.to > tr.from ? [t('shell.to', { skill: skillWord(tr.skill), from: tr.from, to: tr.to })] : []).concat(signed(tr.xp, t('shell.skill_xp', { skill: skillWord(tr.skill) })));

/**
 * THE YARD TOOK OVER (see the header): `h`, the session the server says now, is a training session it opened after the stamp's hunt
 * ended (its plan), so that hunt's line still stands. The server's own link while the yard runs (hunt_after.last names the stamp's
 * hunt, the newest ended one), else the yard's start past the stamp. A training stamp is never taken over: the plan opens none after one.
 */
function yardTookOver(cs, was, h) {
  if (!trainedBy(h.huntId) || (typeof was.h === 'string' && trainedBy(was.h))) return false;
  const a = huntAfterOf(cs);
  if (a && a.last && a.last.session === was.s) return true;
  return Number.isFinite(h.huntFromMs) && h.huntFromMs > was.at;
}

/**
 * THE HERO DIED AND CAME BACK (review 2026-12-31, on a phone: a hero sent back to its party's hunt after a death holds a new session there, so the
 * return left it out: no name, no death, and its gold missing from the total). `h` is the same ground's hunt, under way after the stamp's own ended in a
 * death during the absence: that death's row, else null. Pure.
 */
function cameBackFrom(cs, was, h) {
  if (trainedBy(h.huntId)) return null;
  const row = (deathLogOf(cs) || []).find((r) => r.session === was.s);
  return row && row.atMs > was.at && row.hunt === h.huntId ? row : null;
}

/* ...and the hunts between that death and the one it is in now, oldest first: each ended in a death of its own (review 2026-12-31: a hero that died twice in a
   night had no gold and no word of the second death). null where the server did not name one: no figure then. */
function betweenOf(cs, was, h) {
  const rows = (deathLogOf(cs) || []).filter((r) => r.atMs > was.at && r.session !== was.s && r.session !== h.sessionId);
  return rows.every((r) => r.session) ? rows.sort((x, y) => x.atMs - y.atMs).map((r) => r.session) : null;
}

/* The death that ended the stamp's hunt, in the death popup's words (every number the server's row), or ''. `card`: the card's line, which
   leaves the Level it took to the card's own Level line ("Level 12 → 11"). */
function diedWords(cs, session, card = false) {
  const log = deathLogOf(cs);
  const row = log ? log.find((r) => r.session === session) : null;
  if (!row) return '';
  const w = deathWords(cs, { session, row });
  return [w.title, w.lost, card ? '' : w.level, w.saved].filter(Boolean).map(bare).join(SEP);
}

/* A line's id is its stamp's, so it is told once whichever session it follows. */
const idOf = (was) => 'away:' + was.s.replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 64) + ':' + was.at;

/**
 * THE IDLE LINE (the header, R-01): the hero waited in town after a hunt that ended on its own before the player left (`h`, the stamp's own
 * session, ended at or before the stamp). Null for a Leave by hand, an absence under IDLE_AWAY_MIN_MS, or a stamp already idle. No figure:
 * the facts carry the hunt (its press) and `idle`, and the card reads what the hunt does now from the record (awayNowOf). Pure.
 */
function idleLineOf(cs, was, h, now) {
  const gone = now - was.at;
  if (!endedItself(h) || gone < IDLE_AWAY_MIN_MS) return null;
  const name = nameOf(cs) || t('away.your_hero');
  const said = t('away.card_head', { time: awayWords(gone), who: t('away.card_idle', { name }) });
  return { id: idOf(was), kind: 'away', session: h.sessionId, said, ended: true,
    at: was.at, cameAt: now, minutes: Math.floor(gone / 60000), levels: 0,
    facts: { name, hunt: h.huntId, place: t('away.card_in_town'), gone, idle: true },
    stamp: was, text: said + nowWords(cs, h, now, true) };
}

/**
 * The away line for this character against its stamp, or null. Pure (reads the sections and the residue).
 * @returns {{id: string, kind: 'away', session: string, text: string, said?: string, ended?: boolean, at?: number, cameAt?: number, minutes?: number, levels?: number, facts?: object}|null}
 */
export function awayRecapOf(cs) {
  return awayRecapFrom(cs, judgedStampOf(cs));
}

/** awayRecapOf against a given stamp `was` (the line keeps its own, `stamp`: the alert centre judges it again once the hunt the yard took
    over has been read, src/session/past-hunt.js, whether or not the residue has moved on since). Pure. */
export function awayRecapFrom(cs, was, lastJob = null) {
  /* A hero working in town when the player left: what the job did (./away-work.js). */
  if (isWorkStamp(was)) {
    const now = serverNowOf(cs);
    return Number.isFinite(now) && now - was.at >= AWAY_MIN_MS && awayWorkSettled(cs, was, AWAY_MIN_MS) ? awayWorkLineOf(cs, was, awayWords, lastJob) : null;
  }
  const h = huntOf(cs);
  const lv = levelOf(cs);
  const now = serverNowOf(cs);
  if (!was || !h || !lv || !Number.isFinite(now)) return null;
  /* the session the stamp is of, or the yard that took over from it (the header); any other session is never compared with the stamp's */
  const over = h.sessionId !== was.s, back = over ? cameBackFrom(cs, was, h) : null;
  if (over && !back && !yardTookOver(cs, was, h)) return null;
  const gone = now - was.at;
  if (gone < awayMinMsOf(cs, was)) return null;
  /* A hunt that was over when the player left is no part of the absence (crafter's panel 2026-11-01): its figures are never said. One that
     ended on its own says the night after it once (the header, R-01): the idle line, with no figure. */
  if (!over && h.ended && Number.isFinite(h.endedAtMs) && h.endedAtMs <= was.at) return idleLineOf(cs, was, h, now);
  const name = nameOf(cs) || t('shell.hero');
  /* A TRAINING SESSION is no hunt (Tyler 2026-11-16): "Wren trained Ranged at the Training Yard", never "hunted Training Yard". */
  const yard = over ? null : trainingPhrase(h.huntId);
  /* the stamp's hunt: the session's own, else (the yard took over) the ground the stamp or its death row names */
  const mid = back ? betweenOf(cs, was, h) : [], deaths = over ? [was.s, ...(mid || [])] : [], diedAll = (card) => deaths.map((s) => diedWords(cs, s, card)).filter(Boolean).join(SEP);
  const died = diedAll(false);
  const deathRow = over ? (deathLogOf(cs) || []).find((r) => r.session === was.s) : null;
  const hunt = !over ? h.huntId : typeof was.h === 'string' ? was.h : deathRow ? deathRow.hunt : null;
  const parts = [];
  /* two server answers, the stamp's Level and this one's; a stamp from before `lv` was kept says no Levels, only the XP */
  const from = Number.isSafeInteger(was.lv) && was.lv >= 1 ? was.lv : null;
  /* a death in the absence can take both below the stamp's (QA pass 11: "Level 9 → 8" and no XP beside it) */
  if (from !== null && lv.level !== from) parts.push(t('shell.level_to', { from, level: lv.level }));
  if (lv.xp !== was.xp) parts.push(signed(lv.xp - was.xp, t('shell.xp_of_level')));
  /* the hunt's own tally (gold, kills, its best find) is the session's. Once the yard took over, the envelope's analyzer is the yard's: the
     hunt's is the server's answer for that session (src/session/past-hunt.js, audit 2026-11-18-139 B4), and until it has come nothing is guessed */
  const a = over ? pastHuntOf(cs, was.s) : analyzerOf(cs);
  /* ...and the yard that took over bills the same purse: its fee is in the Gold, or the card says more than the purse moved (C3) */
  /* a hero that came back hunted twice: the hunt it died in and the one it is in now, and each it died in between them: no figure until all are read */
  const since = back && mid ? [...mid.map((s) => pastHuntOf(cs, s)), analyzerOf(cs)] : [], again = since.every(Boolean) ? since : [];
  const gold = back && !again.length ? null : goldOf(was, a, over && !back ? yardPaidOf(cs, h) : 0, again);
  if (gold) parts.push(signed(gold.gold, t('shell.gold_word')));
  const fell = a && a.hero && Number.isFinite(a.hero.kills) && Number.isSafeInteger(was.kills) ? Math.floor(a.hero.kills) - was.kills : null;
  const more = sumOf(again, (x) => (x.hero && Number.isFinite(x.hero.kills) ? Math.floor(x.hero.kills) : null)), kills = !back || fell === null ? fell : again.length && more !== null ? fell + more : null;
  if (kills !== null && kills > 0) parts.push(t('shell.kills', { kills: whole(kills) }));
  const train = (over && !back) || yard ? trainOf(cs, was) : null;
  if (train && yard) parts.push(...trainWords(train));
  /* one label a fact, never clauses on colons (QA audit 2026-11-18 N6; labels, Tyler 2026-11-14): "Away 7 days · Wren hunted Mill Cellar · Level 5 to 10, +1,200 Level XP" */
  const head = t('away.card_head', { time: awayWords(gone),
    who: yard ? t('training.away_trained', { name, skill: skillWord(trainedBy(h.huntId).skill), at: yard.at })
      : hunt ? t('away.card_hunted', { name, ground: huntName(hunt) }) : t('away.card_hunted_off', { name }) });
  /* the absence's best find, gear or a Rare (designer re-read 2026-11-11: the card never named the Iron Platebody): the server's loot tally less what
     it held at the stamp (QA pass 11: one Iron Sword told at 1 h and again at 5 h). A stamp that kept none (the server's mark) names none. */
  const later = was.b ? again.filter((x) => x.hero).map((x) => x.hero.loot) : [];
  const best = (a && a.hero && was.b ? bestFind(a.hero.loot, was.b) : null) || later.map((l) => bestFind(l, {})).find(Boolean) || null;
  /* ...and every find of the absence, best first: the card's Best find is the first one a hero can use or one that sells high, never a copy
     of what the heroes wear (blind playthrough 2026-12-13, C1-F6, C2-F12: away-party.js bestOf) */
  const finds = best ? [...(a && a.hero ? findsOf(a.hero.loot, was.b) : []), ...later.flatMap((l) => findsOf(l, {}))] : [];
  /* the yard that took over: how the hunt ended when the server knows (a death), then the yard and what it trained */
  const then = back ? t('away.done_returned', { name, ground: huntName(h.huntId) }) : over ? t('away.done_started', { name, skill: skillWord(trainedBy(h.huntId).skill) }) : '';
  const tail = over ? [died, then, train ? trainWords(train).join(', ') : ''].filter(Boolean).map(bare).join(SEP) : '';
  const said = head + (parts.length ? SEP + parts.join(', ') : '') + (tail ? SEP + tail : '');
  /* `minutes`, `levels`: the absence and the Levels gained, as the line says them (telemetry reads them, alerts.js: nothing else does).
     `facts`: the same differences for the away card (windows/away.js, UI audit 2026-11-18 #2), each two server answers or null. The id is the
     stamp's, so a line is told once whichever session it follows; `session` is the one the record says now (awayLineNow follows it). */
  const place = yard ? yard.doing : over && !back ? (trainingPhrase(h.huntId) || {}).doing || '' : hunt ? huntName(hunt) : '';
  return { id: idOf(was), kind: 'away', session: h.sessionId, said, ended: h.ended, brief: briefOf({ name, place, there: (h.ended && Number.isFinite(h.endedAtMs) ? h.endedAtMs : now) - was.at, xp: lv.xp - was.xp, gold: gold && gold.gold }),
    at: was.at, cameAt: now, minutes: Math.floor(gone / 60000), levels: from !== null ? Math.max(0, lv.level - from) : 0,
    /* `place`: where the hero is NOW, as huntSaid prints it: the yard that took over, never the hunt that ended before it (v0.3.40 player check) */
    facts: { name, hunt, place, gone, lvFrom: from, lvTo: lv.level, xp: lv.xp - was.xp,
      ...(gold || { gold: null }), kills, best, finds,
      train, died: diedAll(true), after: then, tookOver: over && !back, cameBack: !!back, falls: deaths.length,
      /* `ask`: the session whose tally the line still waits for, one at a time; `deathSession`: a death during the absence (the card's Bless again) */
      ask: over && !a ? was.s : (mid || []).find((s) => !pastHuntOf(cs, s)) || null, deathSession: over ? (deathRow ? was.s : null) : h.ended && h.endReason === 'died' ? h.sessionId : null },
    stamp: was,
    text: said + nowWords(cs, h, now) };
}

/* Every fact on the line is a label (Tyler 2026-11-14), joined by SEP; a row that still ends on a period (the death popup's) is trimmed. */
const SEP = ' · ';
const bare = (s) => s.replace(/\.$/, '');

/* How long ago it ended, '' under the shortest absence the line speaks of. */
const agoOf = (h, now) => (Number.isFinite(h.endedAtMs) && now - h.endedAtMs >= AWAY_MIN_MS ? awayWords(now - h.endedAtMs) : '');

/**
 * What the hunt is doing now, from the envelope, as facts (the away card draws them, nowWords says them): `ended`, `ago` how long ago it
 * ended ("6 days", '' when just now or when a wait says the time itself), `why` its end in words, `next` what the hero did after,
 * `stamina` the stamina left in words (none on a training session: the yard spends none, Tyler 2026-11-16), `training`.
 */
function nowFacts(cs, hunt, now, idle = false) {
  const h = withFloor(cs, hunt);   // with the gold reserve it ended at, which its tip reads
  const name = nameOf(cs) || t('shell.hero');
  const st = staminaOf(cs);
  const stamina = st && st.shownMs > 0 ? awayWords(st.shownMs) : null;
  /* WHAT CAME AFTER (./after-hunt.js, designer re-read 2026-11-11 #2): the job the server put the hero back on, or how long it
     waited in town and the one thing that would have filled that time. A wait says the time itself, so "ago" is not said twice. */
  const state = h.ended && typeof cs.read === 'function' ? cs.read('state') : null;
  /* an idle line's hunt ended before the player left: it says how long ago, never the wait beside another span (QA pass 12: "Away 12 h 1 min" over
     "Waited in town: 12 h 16 min"), and keeps its tip */
  const at = idle ? h.endedAtMs : now;
  const after = h.ended ? afterHuntOf(state, h, at, null, picksPartyRule(cs)) : null;
  const waited = !!after && after.kind === 'waited' && after.idleMs >= WAITED_FROM_MS;
  const ago = h.ended && !waited ? agoOf(h, now) : '';
  /* the hunt's own choice first (Tyler 2026-11-15, the itinerary): gone to the yard, or why it waited instead */
  const done = h.ended ? afterDoneWords(cs, h.sessionId, name) : '';
  const said = done || (after ? afterHuntWords(state, h, at, name, spareSupplyOf(cs), staminaFreeOf(cs).flatMap((l) => l.words), picksPartyRule(cs)) : '');
  const next = bare(said);
  /* the stamina end's sentence already names the stamina-free loops, so the away card's row of them goes without its own line */
  const freeSaid = !done && !!after && after.kind === 'waited' && after.next === 'away.next_stamina' && !!said;
  if (trainedBy(h.huntId)) return { training: true, ended: h.ended, ago, why: h.ended ? trainingEndWords({ reason: h.endReason }) : '', next, stamina: null };
  /* a friend's end says what ended it (`end_by_why`, the alert's and the summary's words): "left the hunt" for a friend whose stamina ran out was the panel's report */
  /* OUT OF GOLD SAYS WHY (post-patch audit 2026-11-18 B3): what the store's supplies cost against the coins, the hunt's own tally, and the
     reserve it fell to, the server's setting (summary-model.js goldOutWords, the end card's same words) */
  const goldOut = h.ended && h.endReason === 'gold_out' ? goldOutWords((analyzerOf(cs) || {}).hero, h.goldFloor) : '';
  const why = goldOut ? bare(goldOut) : h.ended ? bare(runEndWords(h.endReason, h.endBy, h.huntId) || cameHomeWords(h.endReason, h.endBy, h.endWhy, name) || STAMINA_WORDS[h.endReason] || endLabel(h.endReason)) : '';
  return { training: false, ended: h.ended, ago, why, next, stamina, freeSaid };
}

/* What the hunt is doing now, in the line's words: the stamina left, or how long ago it ended and the stamina rested since. `idle`: the idle line's,
   which never says what came next. */
function nowWords(cs, h, now, idle = false) {
  const f = nowFacts(cs, h, now, idle), ago = f.ago;
  const then = f.next && !idle ? SEP + f.next : '';
  /* A TRAINING SESSION says its own label ("Training ended (no gold for the next hour), 2 h 5 min ago."), and no stamina. */
  if (f.training) {
    if (!f.ended) return SEP + t('training.away_still');
    return SEP + (ago ? t('training.away_ended_ago', { why: f.why, time: ago }) : f.why) + then;
  }
  return f.ended
    ? SEP + (ago ? t('away.card_ended_ago', { time: ago }) : t('away.card_ended')) + (f.why ? SEP + f.why : '') + then + (f.stamina ? SEP + t('away.card_stamina', { time: f.stamina }) : '')
    : SEP + (f.stamina ? t('away.card_still_stamina', { time: f.stamina }) : t('away.card_still'));
}

/**
 * THE AWAY CARD'S NOW (UI audit 2026-11-18 #2; windows/away.js): the facts of the alert `a`'s hunt as the record says them now, or null when
 * the line is over (awayLineNow) or is a town job's (its words are its own). Pure.
 */
export function awayNowOf(cs, a) {
  if (!a || a.work || awayLineNow(cs, a) === null) return null;
  const h = huntOf(cs), now = serverNowOf(cs);
  return h && Number.isFinite(now) ? { ...nowFacts(cs, h, now, a.facts.idle), level: (levelOf(cs) || {}).level } : null;   // `level`: the hero's now, the card's Reached
}

/**
 * The away alert `a` (awayRecapOf's) as the record says it now, or null when it is over: another hunt is the character's now, or
 * the hunt was running when the card came up and has ended since (past the return's own settle, endedOnReturn). Pure.
 */
export function awayLineNow(cs, a) {
  const h = huntOf(cs);
  if (a.work) { const w = workStampOf(cs); return newWorkSince(cs, a.stamp) || (a.still && !(w && w.s === a.work)) || (h && !h.ended) ? null : a.text; }
  if (!h || h.sessionId !== a.session || (h.ended && !a.ended && !endedOnReturn(h, a))) return null;
  const now = serverNowOf(cs);
  /* the idle line keeps its own now: the hunt's end and the stamina, never "Still hunting" (another hunt open has taken the card above) */
  return Number.isFinite(now) ? a.said + nowWords(cs, h, now, a.facts.idle) : a.text;
}

/** May the line be judged now? False until the record and the server's clock are in, and while a town job's return waits for the settle that pays it (./away-work.js). */
export function awaySettled(cs) {
  if (!cs.record || !Number.isFinite(serverNowOf(cs))) return false;
  const was = judgedStampOf(cs);
  return !isWorkStamp(was) || awayWorkSettled(cs, was, AWAY_MIN_MS);
}

/** Record the hunt the player came back to (see the header), and the stamp its line was told from (`at`, awayMinMsOf). Written once per
    return; display state only. */
export function markBack(cs, session, at) {
  if (typeof session !== 'string' || typeof cs.setResidue !== 'function') return false;
  const r = (cs.record && cs.record.residue && cs.record.residue.coach) || {};
  return r.back === session ? false : cs.setResidue('coach', Object.assign({}, r, { back: session, backAt: Number.isSafeInteger(at) ? at : undefined }));
}

/**
 * A RETURN NO STAMP COVERS (played 2026-11-04: "Your hero just ate" over a hunt ten hours old, the first thing the return said): this page's first read of a hunt it never stamped (a tab killed
 * seconds after Enter), already older than the shortest absence the line speaks of. There are no numbers to tell, but its just-now cards are old, so they stand aside as on any return.
 */
export function backWithNoStamp(cs) {
  const h = huntOf(cs), was = judgedStampOf(cs), a = analyzerOf(cs);
  if (!h || h.ended || (was && was.s === h.sessionId) || !a || !Number.isFinite(a.sessionMs) || a.sessionMs < AWAY_MIN_MS) return false;
  return markBack(cs, h.sessionId);
}

/** Is `was` the pinned stamp of a card still owed (THE CARD STAYS)? A job's until its card goes; a hunt's while its line can be told. Pure. */
export function pinStands(cs, was) {
  if (!was || was.o !== 1) return false;
  return isWorkStamp(was) ? !newWorkSince(cs, was) : awayRecapFrom(cs, was) !== null;
}

/** The card came up (alerts.js): pin the stamp its line `a` was told from. */
export function pinAway(cs, a) {
  const was = a && a.stamp;
  if (!was || typeof cs.setResidue !== 'function') return false;
  const own = stampOf(cs);
  return own && own.o === 1 && own.s === was.s && own.at === was.at ? false : cs.setResidue('awaySeen', Object.assign({}, was, { o: 1 }));
}

/** The card went (closed, or a new hunt took it): un-pin line `a`'s stamp. */
export function unpinAway(cs, a) {
  const own = stampOf(cs), was = a && a.stamp;
  if (!own || own.o !== 1 || !was || own.s !== was.s || own.at !== was.at || typeof cs.setResidue !== 'function') return false;
  const out = Object.assign({}, own);
  delete out.o;
  return cs.setResidue('awaySeen', out);
}

/**
 * Renew the stamp when it is due: a hunt not stamped yet, one last stamp for a hunt seen ended, else by age (see the header).
 * ONCE SEEN, IT'S SEEN (full-game audit 2026-11-18 A23: another hero's card, "Away 216 h ... Bryony hunted Wickstead", came back on every
 * return for nine days): a line over an ended hunt the player has read (`told`, the alert centre's) moves the stamp past it, so no later
 * return can raise it again, whatever its id or the saved list's bound.
 * @param {object} cs
 * @param {boolean} [leaving]  the page is being left: the stamp is now, unless the last one is under LEAVE_EVERY_MS old
 * @param {(id: string) => boolean} [told]  has the line with this id been shown and read
 * @param {boolean} [force]  ONE WINDOW FOR EVERY HERO (QA pass 8: "Away 27 min" over 339 kills for one hero and 51 for another in one hunt):
 *   another open hero's running-hunt stamp was just renewed, so this one's is renewed with it, whatever its age (src/shell/alerts.js)
 */
export function stampAway(cs, leaving = false, told = null, force = false) {
  if (typeof cs.setResidue !== 'function') return false;
  const was = stampOf(cs);
  if (pinStands(cs, was)) return false;
  const work = workStampOf(cs);
  if (work) {
    const young = leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS;
    return was && was.s === work.s && sameJobs(was, work) && work.at - was.at < young ? false : cs.setResidue('awaySeen', work);
  }
  const h = huntOf(cs);
  /* A job that stopped in view, with no hunt running: the next return has nothing of it to tell. */
  if (isWorkStamp(was) && (!h || h.ended)) { const now = serverNowOf(cs); return Number.isFinite(now) ? cs.setResidue('awaySeen', { s: IDLE_STAMP, at: Math.floor(now) }) : false; }
  const next = awayStampOf(cs, h);
  if (!next) return false;
  if (h.ended) {
    const due = awayRecapOf(cs);
    /* a line read is retired: the stamp goes idle past the end, where no line is due, neither the hunt's nor its night's (R-01), and its own
       write re-runs this and finds none */
    if (due && typeof told === 'function' && told(due.id) && next.at >= h.endedAtMs) return cs.setResidue('awaySeen', { s: IDLE_STAMP, at: next.at });
    /* only the hunt this stamp is for (an idle stamp stays idle), and never over a line still due: a new stamp would be a new line about the same hunt */
    if (due || !was || was.s !== next.s) return false;
    /* the one last stamp before the end lands past it (a write re-runs this through its listeners, so a clock short of the end must not stamp at all) */
    if (was.at < h.endedAtMs) return next.at >= h.endedAtMs ? cs.setResidue('awaySeen', next) : false;
    /* THE NIGHT AFTER (R-01, the header): past the end, a hunt that ended on its own is renewed as a running one is, so its idle line counts
       from the leave; one the player left by hand never writes again */
    if (!endedItself(h) || next.at - was.at < (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS)) return false;
  } else if (!force && was && was.s === next.s && (was.lv === next.lv || !Number.isSafeInteger(was.lv)) && next.at - was.at < Math.min(awayMinMsOf(cs, null), (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS))) return false;
  /* A LEVEL IN VIEW RENEWS IT (newcomer audit 2026-12-05, played: the away card read "Level 5 → 10" for the three heroes not on screen and "8 → 10" for
     the one that was). Only the hero on screen has the server's watched mark (1060-watched-stamp.sql); the others are judged from this stamp, renewed
     by age, so a Level gained since its last renewal was told again as gained away. A stamp whose Level the server has moved is renewed at once:
     the card's start Level is always the one the hero held when the player left. A Level is one put a hero, the same debounced burst (setResidue). */
  return cs.setResidue('awaySeen', next);
}
