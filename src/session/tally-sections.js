// ════════════════════════════════════════════════════════════════════════
// src/session/tally-sections.js — TAMSIN'S TALLY AS THE SERVER SEES IT, READ SAFELY.
//
// PURE. Reads the `tally` section (supabase/migrations/2026-12-23-tally-tasks.sql,
// hr_tally_section) of the record a CharacterSession holds:
//   { held: [{ place, task, hunt, monster, kills, target, keep, done, done_at, wait }],
//     paid_today, per_day, held_max, weight, order: [slot…],
//     recent: [{ claim, at, task, gold, item, qty, pick, cache?, stored? }], day_ends_at }   (cache: the sealed cache a pay brought, 1555-tally-daily-board.sql;
//     stored: the item ids of it that went to Storage, the bag having no room, 2340-tally-to-storage.sql)
// Every number is the server's: the kills (counted inside the hunt settle, never
// here), whether a task is done, how many she paid today and why one waits. The
// section is REPLACED by each envelope (CLAUDE.md §6): one parse per section object,
// nothing kept from an older one. Null = the server sent no tally yet, and every
// Tally control stays off (fail safe).
// ════════════════════════════════════════════════════════════════════════
import { tallyTask } from '../data/tally-tasks.js';
import { callOfHunt } from '../data/boss-calls.js';
import { t } from '../data/player-text.js';
import { say } from '../data/lang.js';
import { namedMany } from '../data/plurals.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ID = /^[a-z0-9_]{1,64}$/;
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const WEIGHTS = new Set(['heavy', 'medium', 'light']);
const SEEN = new WeakMap();

function heldRow(r) {
  if (!isObj(r) || !ID.test(String(r.task)) || !ID.test(String(r.hunt)) || !ID.test(String(r.monster))) return null;
  const kills = count(r.kills), target = count(r.target), place = count(r.place);
  if (kills === null || target === null || target < 1 || place === null) return null;
  return Object.freeze({ place, task: r.task, hunt: r.hunt, monster: r.monster, kills: Math.min(kills, target), target,
    keep: r.keep === true, done: r.done === true, doneAt: typeof r.done_at === 'string' ? r.done_at : null,
    wait: r.wait === 'bag_full' ? 'bag_full' : null });
}

function paidRow(r) {
  if (!isObj(r) || typeof r.claim !== 'string' || !ID.test(String(r.task)) || !ID.test(String(r.item))) return null;
  const gold = count(r.gold), qty = count(r.qty);
  if (gold === null || qty === null) return null;
  return Object.freeze({ claim: r.claim, at: typeof r.at === 'string' ? r.at : null, task: r.task, gold, item: r.item, qty,
    pick: r.pick === 'piece' ? 'piece' : 'material', cache: typeof r.cache === 'string' && ID.test(r.cache) ? r.cache : null,
    stored: Object.freeze((Array.isArray(r.stored) ? r.stored : []).filter((id) => id === r.item || id === r.cache)) });
}

/**
 * `tally`: { held, paidToday, perDay, heldMax, weight, order, recent, dayEndsAt }, or null.
 * @param {object} cs  a CharacterSession (or anything with read(key))
 */
export function tallyOf(cs) {
  const raw = cs && typeof cs.read === 'function' ? cs.read('tally') : undefined;
  return parseTally(raw);
}

/** The same read over a raw section object (the board's answer carries one too). */
export function parseTally(raw) {
  if (!isObj(raw)) return null;
  const had = SEEN.get(raw);
  if (had) return had;
  const perDay = count(raw.per_day), heldMax = count(raw.held_max), paidToday = count(raw.paid_today);
  if (perDay === null || heldMax === null || paidToday === null) return null;
  const out = Object.freeze({
    held: Object.freeze((Array.isArray(raw.held) ? raw.held : []).map(heldRow).filter(Boolean).slice(0, heldMax)),
    paidToday, perDay, heldMax,
    weight: WEIGHTS.has(raw.weight) ? raw.weight : null,
    order: Object.freeze((Array.isArray(raw.order) ? raw.order : []).filter((s) => ID.test(String(s)))),
    recent: Object.freeze((Array.isArray(raw.recent) ? raw.recent : []).map(paidRow).filter(Boolean)),
    dayEndsAt: typeof raw.day_ends_at === 'string' ? raw.day_ends_at : null,
  });
  SEEN.set(raw, out);
  return out;
}

/** Does held task `x` count in hunt `hunt`? On its own ground, and in the Call Out room of its boss: each fight won there is one kill of him
    (1943-tally-called-wins.sql). Pure. */
export function countsIn(x, hunt) {
  const call = callOfHunt(hunt);
  return x.hunt === hunt || (!!call && call.from === x.hunt && call.of === x.monster);
}

/** The held tasks that count in one hunt (the hunt cards and the HUD during that hunt). */
export function heldOn(tally, hunt) {
  return tally ? tally.held.filter((x) => countsIn(x, hunt)) : [];
}

/** The first of `list`'s grounds with an unfinished held task whose Levels fit a hero of `level`: its hunt id, or null. Pure. */
export function taskGround(tally, list, level) {
  const row = Number.isInteger(level) ? list.find((r) => r.band[0] <= level && level <= r.band[1] && heldOn(tally, r.hunt).some((x) => !x.done)) : null;
  return row ? row.hunt : null;
}

/** A task's label opening a line ("The Rat King"), or its id. Pure. */
export const labelOf = (task) => { const row = tallyTask(task); return row ? row.label.charAt(0).toUpperCase() + row.label.slice(1) : task; };

/** "Gray Wolves 112/200" — the board's label of the task, the server's count. */
export function tallyLine(h) {
  return (tallyTask(h.task) ? labelOf(h.task) : t('link.tally')) + ' ' + h.kills + '/' + h.target;
}

/** What counts toward a task, as a label: its monster alone, not the ground's every kill (blind playtest 2026-10-31: "Every
    kill in Meadowbrook Thicket counts" over 32 kills and 11/200): "Gray Wolves in Meadowbrook Thicket". `where`: the ground's name. Pure. */
export function countsWords(task, where) {
  const row = tallyTask(task);
  return row ? t('link.in', { label: row.label, where }) : where;
}

/** Her pick in words: "an Apprentice Hat", "Iron Boots", "4 Slime Gel", "1 Bone" (`nameOf(id, n)`: an item's name beside a
    count of n, bits.js itemNameFor). A name already in the plural takes no article (the panel 2026-11-01: "an Iron Boots"). */
export function pickWords(pick, nameOf) {
  if (!pick || !pick.item) return '';
  const n = nameOf(pick.item);
  if (pick.kind === 'piece' || pick.pick === 'piece') return namedMany(n) ? n : t(/^[aeiou]/i.test(n) ? 'link.an_item' : 'link.a_item', { item: n });
  return pick.qty + ' ' + nameOf(pick.item, pick.qty);
}

/** What of a pay went to Storage, in words ("3 Fine Tempering Salts", "a Foreman's Crate"), one a piece; empty when the bag took it all. Pure. */
export function storedWords(pay, nameOf) {
  return (pay.stored || []).map((id) => pickWords(id === pay.item ? pay : { kind: 'piece', item: id }, nameOf));
}

const HOUR_MS = 3600000;
/** "6 h" or "20 m" until the server's day ends, or '' once it has (the next envelope brings the new day). Display only. Pure. */
export function resetWords(dayEndsAt, nowMs) {
  const end = dayEndsAt ? Date.parse(dayEndsAt) : NaN;
  if (!Number.isFinite(end) || !Number.isFinite(nowMs) || end <= nowMs) return '';
  const left = end - nowMs;
  return left >= HOUR_MS ? say('{h}h', { h: Math.ceil(left / HOUR_MS) }) : say('{m}m', { m: Math.max(1, Math.ceil(left / 60000)) });
}

/**
 * Why a DONE task is not paid yet, in the words the board and the HUD use.
 * @param {object} tt       tallyOf()
 * @param {object} h        a held row with done = true
 * @param {boolean} hunting the hero's hunt section says it is hunting
 * @param {number} [nowMs]  the server clock: a day's pay used up names the reset her header counts down to (critic 1 F8: "tomorrow" beside "resets in 2 h")
 */
export function waitWords(tt, h, hunting, nowMs) {
  if (!h || !h.done) return '';
  if (tt.paidToday >= tt.perDay) {
    const left = resetWords(tt.dayEndsAt, nowMs);
    return t('link.done_tamsin_pays_for_tasks_a_day_so', { perDay: tt.perDay, left: left ? t('link.after_the_reset_in', { left }) : t('link.tomorrow') });
  }
  if (h.wait === 'bag_full') return t('link.done_make_room_in_your_bag_for_what');
  return hunting ? t('link.done_tamsin_pays_when_you_are_back_in') : t('link.done_visit_tamsin_to_be_paid');
}
