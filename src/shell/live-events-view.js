// ════════════════════════════════════════════════════════════════════════
// src/shell/live-events-view.js — WHAT A PLAYER READS OF THE CALENDAR (Tyler 2026-11-07 "live events from data"; the 28 day cycle and the
// Hearthrise are the designer's ruling D-7; the server, supabase/migrations/2027-03-22-live-events.sql and 1043-hearthrise.sql).
//
// PURE. One reader for every surface, so the plate, a Hunts line, a ground's page, the Character sheet and the Great Hearth say the same:
//   plateLines(cs)            the plate over the World (widgets/event-plate.js): an event on now, or starting within a day; on a quiet
//                             weekend ONE quiet line naming what comes next and in how many days (D-7: the banner always says what is next)
//   rowLines(cs, hunt)        a Hunts line: an XP event or a ground weekend only where it names the ground
//   groundLines(cs, hunt)     the ground's page: every XP event and ground weekend on now that reaches this ground, and its weekend in the week before
//   findsOn(cs)               what a ground weekend on now makes a Rare worth on its ground, for the chances the pages print
//   sheetXpLine(cs)           the Character sheet's experience bonus line: every XP event on now, its name and what it adds
//   fireLines(cs)             the Great Hearth's fire (D-7 section 1.5): its marks, when it lights and at what size, the fuel to the next mark
//
// THE SERVER DECIDES EVERYTHING. The events are the envelope's `live_events` (null when every switch is off: then every reader here
// answers nothing, so nothing new shows anywhere), the fire its `hearth_fire`. The percent is the server's dial (the Hearthrise's lit
// size, or before it lights the size the fire would light at now), the times are its windows read against its clock
// (CharacterSession.serverNow). A window that has closed on the server's clock is gone at once, before the next envelope says so.
// ════════════════════════════════════════════════════════════════════════
import { eventWordsOf, liveEventsOf, fireOf } from '../session/live-event-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { levelOf } from '../session/character-sections.js';
import { LIVE_EVENT_SHOWN, LIVE_EVENT_TYPES } from '../data/live-events.js';
import { FIRE_WORDS } from '../data/hearthrise.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { timeLeft, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { joinWords, dec } from '../data/lang.js';

const DAY_MS = 86400000;
const ON = new Set(['on', 'ending']);

/* A permille dial as the percent it adds: 1250 reads 25, 1255 reads 25.5. */
const pctOf = (pm) => (pm - 1000) / 10;

/* The dials a hero gains by: Level XP a kill, or a Rare's chance on one ground (a ground weekend, MM-42). */
const GAIN = new Set(['xpPm', 'findPm']);
const gains = (e) => GAIN.has(e.dial);
/* A ground weekend's ground by name, from the server's scope; '' for every other event. */
const placeOf = (e) => (e.dial === 'findPm' && HUNT_INDEX[e.scope[0]] ? HUNT_INDEX[e.scope[0]].name : '');

/* An event's words filled: {ground} a ground weekend's ground, {pct} the server's dial, {start} and {end} how long until it begins and is over
   (owner, 2026-12-22: what is still to come is a length, never a clock time). */
function fill(line, x) {
  const vars = { pct: dec(pctOf(x.e.pm)), start: timeLeft(x.e.startsMs - x.ref), end: timeLeft(x.e.endsMs - x.ref), ground: placeOf(x.e), name: x.w.name };
  return String(line || '').replace(/\{(pct|start|end|ground|name)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k]));
}

/* soon | on | ending | later | null (over), on the SERVER's clock; with no clock yet, the server's own `live` at its read. */
function stateOf(e, now) {
  if (now === null) return e.live ? 'on' : 'later';
  if (now >= e.endsMs) return null;
  if (now >= e.startsMs) return e.endsMs - now <= LIVE_EVENT_SHOWN.endingMs ? 'ending' : 'on';
  return e.startsMs - now <= LIVE_EVENT_SHOWN.soonMs ? 'soon' : 'later';
}

const clockOf = (cs) => { const c = serverNowOf(cs); return Number.isFinite(c) ? c : null; };

/**
 * The server's events this hero can read, each with its words and its state: [{ e, w, state, now, ref }]. `now` is the server's
 * clock (null before one came), `ref` the instant that names a day (the server's, else this machine's: a word, never a number). An
 * event the data has no words for (or names under another type) is left out, never guessed at; one a Game Master made brings its own name.
 */
function eventsNow(cs) {
  const list = liveEventsOf(cs);
  if (!list) return [];
  const now = clockOf(cs);
  const ref = now === null ? Date.now() : now;
  const out = [];
  for (const e of list) {
    const w = eventWordsOf(e);
    if (!w || (e.dial === 'findPm' && !placeOf(e))) continue;
    const state = stateOf(e, now);
    if (state) out.push({ e, w, state, now, ref });
  }
  return out;
}

const reaches = (e, id) => e.scope.includes('world') || e.scope.includes(id);
const ending = (x) => x.state === 'ending' && x.now !== null;
/* The ground a press on the plate opens Hunts on: the first an XP event or a ground weekend names, or null (the window as it was). */
const groundOf = (e) => (gains(e) ? e.scope.find((s) => s !== 'world') || null : null);

/* What an event still days off will give, from its type's own range (the fire sets the size as it is lit) and its own window: "+10–25% Level
   XP for 3 days"; a ground weekend's size is its row's: "+25% Rare Drop Chance for 3 days". '' for one that moves no number (a world boss: its name is what it is). */
function givesWords(e) {
  const type = LIVE_EVENT_TYPES[e.type];
  if (!type || !gains(e) || !type.range) return '';
  const count = Math.max(1, Math.round((e.endsMs - e.startsMs) / DAY_MS));
  if (e.dial === 'findPm') return t('events.next_finds', { pct: dec(pctOf(e.pm)), count });
  if (e.name) return t('events.next_xp', { pct: dec(pctOf(e.pm)), count });
  return t('events.next_gives', { low: String(pctOf(type.range[0])), high: String(pctOf(type.range[1])), count });
}

/**
 * The plate: [{ id, head, when, title, soon, gain, ending, hunt }] for each event on now or starting within a day, in the server's
 * order; with none, ONE quiet line for what comes next and what it gives ("Next: Hearthrise in 6 days", "+10–25% Level XP for 3 days"),
 * in its last week and from Level 10: 28 days out it told a new hero nothing (2026-12-18). The Great Hearth lists it always.
 * `hunt` is the ground a press opens Hunts on (null: the window as it was).
 */
export function plateLines(cs) {
  const out = [];
  const all = eventsNow(cs);
  for (const x of all) {
    if (x.state === 'later') continue;
    const { e, w } = x;
    const soon = x.state === 'soon';
    const when = soon ? t(e.dial === 'findPm' ? 'events.plate_starts_finds' : 'events.plate_starts', { pct: dec(pctOf(e.pm)), left: timeLeft(e.startsMs - x.ref) }) : t('events.plate_ends', { left: timeLeft(e.endsMs - x.ref) });
    out.push({ id: e.id, head: fill(soon ? w.name : w.chip, x), when, title: fill(soon ? w.soon : w.on, x),
      soon, gain: gains(e), ending: ending(x), hunt: groundOf(e) });
  }
  if (out.length) return out;
  const next = all.filter((x) => x.state === 'later').sort((a, b) => a.e.startsMs - b.e.startsMs)[0];
  if (!next) return out;
  const days = Math.max(1, Math.ceil((next.e.startsMs - next.ref) / DAY_MS));
  const lv = levelOf(cs);
  if (days > LIVE_EVENT_SHOWN.nextDays || !lv || !(lv.level >= LIVE_EVENT_SHOWN.nextLevel)) return out;
  return [{ id: next.e.id, head: t('events.next_in', { event: fill(next.w.name, next), count: days }), when: givesWords(next.e), title: fill(next.w.soon, next),
    soon: true, gain: false, ending: false, hunt: next.e.dial === 'findPm' ? groundOf(next.e) : null }];
}

/** A Hunts line's event words: [{ id, words }]. An XP event or a ground weekend, only on a ground it names. */
export function rowLines(cs, hunt) {
  const out = [];
  for (const x of eventsNow(cs)) {
    if (ON.has(x.state) && gains(x.e) && x.e.scope.includes(hunt)) out.push({ id: x.e.id, words: fill(x.w.hunts, x) });
  }
  return out;
}

/** The ground's page: [{ id, head, tail, plain }] for each XP event or ground weekend on now that reaches it: its percent and when it ends; a ground
    weekend from a week before it starts (`plain`), so a hunt can be planned for it (played 2026-12-23: the Glade's page said nothing the day before). */
export function groundLines(cs, hunt) {
  const out = [];
  for (const x of eventsNow(cs)) {
    if (!gains(x.e) || !reaches(x.e, hunt)) continue;
    if (!ON.has(x.state)) {
      if (x.e.dial === 'findPm' && x.e.startsMs - x.ref <= LIVE_EVENT_SHOWN.nextDays * DAY_MS) out.push({ id: x.e.id, head: fill(x.w.next, x), plain: true, own: true, tail: t('events.starts_in', { left: timeLeft(x.e.startsMs - x.ref) }) });
      continue;
    }
    out.push({ id: x.e.id, head: fill(x.w.page, x), plain: false, own: x.e.scope.includes(hunt),
      tail: t('events.ends_in', { left: timeLeft(x.e.endsMs - x.ref) }) });
  }
  return out;
}

/** What the ground weekends on now make a Rare worth, { [hunt]: 1.25 }, for the chances a ground's and a creature's pages print (ground-fight.js
    `at.findMult`); the larger holds were two ever on one ground, as the settle reads it. Played 2026-12-23: +25% stood over the chances of any day. */
export function findsOn(cs) {
  const out = {};
  for (const x of eventsNow(cs)) if (ON.has(x.state) && x.e.dial === 'findPm') for (const h of x.e.scope) out[h] = Math.max(out[h] || 1, x.e.pm / 1000);
  return out;
}

/**
 * THE CHARACTER SHEET'S EXPERIENCE BONUS FROM EVENTS (retention dive 2026-11-20: "Experience bonuses: None right now" on the sheet while the
 * plate said "+25% Level XP" and the settle paid it): { name, words } for every XP event on now that adds something, its name and its chip
 * ("+25% Level XP"), with the grounds it names when it is not world-wide, or null when none is on. Two events read as one line, joined.
 */
export function sheetXpLine(cs) {
  const on = [];
  for (const x of eventsNow(cs)) {
    if (!ON.has(x.state) || x.e.dial !== 'xpPm' || !(x.e.pm > 1000)) continue;
    const grounds = x.e.scope.includes('world') ? [] : x.e.scope.map((h) => (HUNT_INDEX[h] ? HUNT_INDEX[h].name : null)).filter(Boolean);
    if (!x.e.scope.includes('world') && !grounds.length) continue;
    on.push({ name: x.w.name, words: fill(x.w.chip, x) + (grounds.length ? ' ' + t('events.sheet_where', { where: grounds.join(', ') }) : '') });
  }
  return on.length ? { name: joinWords(on.map((x) => x.name)), words: on.map((x) => x.words).join(', ') } : null;
}

/**
 * THE GREAT HEARTH'S FIRE (D-7 section 1.5, the designer's words): { title, marks, lights, next, explain } as lines, or null while the
 * server sends no fire. While a Hearthrise burns, `lights` is the lit line ("The Hearthrise is lit. +16% Level XP until ...").
 */
export function fireLines(cs) {
  const f = fireOf(cs);
  if (!f) return null;
  const now = clockOf(cs);
  const ref = now === null ? Date.now() : now;
  const pct = (pm) => dec(pctOf(pm));
  const lit = f.lit && (now === null || (now >= f.lit.startsMs && now < f.lit.endsMs)) ? f.lit : null;
  const fillOf = (line, vars) => String(line).replace(/\{(marks|start|pct|need|end)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k]));
  return {
    title: FIRE_WORDS.title,
    marks: fillOf(FIRE_WORDS.marks, { marks: String(f.marks) }),
    lights: lit ? fillOf(FIRE_WORDS.lit, { pct: pct(lit.pm), end: timeLeft(lit.endsMs - ref) })
      : f.next ? fillOf(FIRE_WORDS.lights, { start: timeLeft(f.next.startsMs - ref), pct: pct(f.pm) }) : '',
    next: f.full ? FIRE_WORDS.full : f.need !== null ? fillOf(FIRE_WORDS.next, { need: whole(f.need) }) : '',
    explain: FIRE_WORDS.explain,
    full: f.full, of: f.of, filled: f.marks,
  };
}
